/**
 * Mi día (`quests`, full): the kid's real day. Day ring + racha on top, the Regalo del día until it
 * is opened, then the tabs Tareas de hoy / Aventuras / Estudio, and the ¡Día completo! banner.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { dailyGift, dayProgress, ownTasks, questLog, streakInfo, type LifeRow, type OwnTasksInfo } from '../../core/selectors';
import { isBoostQuest } from '../../core/quests';
import type { IslandQuest, LifeQuest, StudyQuest, TaskId } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave } from '../app/context';
import {
  Button, Chip, ConfirmDialog, EmptyState, Icon, Panel, QuestCard, Ring, Tabs, confetti, cx, prefersReducedMotion, toast, type FxPoint, type IconName, type QuestStatus, type TabItem, type Tone,
} from '../kit';
import { DailyGiftCard } from './quests/DailyGift';
import { CATEGORY_TONE, burstReward, centerOf, iconOr, rewardChips, useReader, worked } from './quests/shared';
import { AddGoalSheet, AddGoalTile } from './quests/OwnGoals';
import { StudyList } from './quests/StudyList';
import { repeatText } from './quests/goalIdeas';
import { StoryCard } from './story/StoryCard';
import './Quests.css';

type TabId = 'life' | 'island' | 'study';

const GROUPS: { id: LifeRow['timeOfDay'] | 'carried'; label: string; icon: IconName; tone: Tone }[] = [
  { id: 'manana', label: 'En la mañana', icon: 'sun', tone: 'honey' },
  { id: 'tarde', label: 'En la tarde', icon: 'cloud', tone: 'peach' },
  { id: 'noche', label: 'En la noche', icon: 'moon', tone: 'lilac' },
  { id: null, label: 'A cualquier hora', icon: 'clock', tone: 'sky' },
  { id: 'carried', label: 'De otros días', icon: 'calendar', tone: 'paper' },
];

const kitStatus = (s: string): QuestStatus => (s === 'rejected' ? 'passed' : (s as QuestStatus));

/** True on phones (the day ring and a few paddings are smaller). Follows rotation and window resizes. */
function useNarrow(): boolean {
  const query = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 699.98px)').matches;
  const [narrow, setNarrow] = useState(query);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia('(max-width: 699.98px)');
    const on = (): void => setNarrow(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return narrow;
}

/**
 * Smooth reordering: remembers where every `[data-flip]` element sat and, after each render, slides the
 * ones that moved from their old place to the new one (FLIP). Positions are `offsetTop` inside the
 * container, so scrolling and the cards' own enter animation never count as movement.
 */
function useFlip(box: { current: HTMLElement | null }): void {
  const before = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const now = new Map<string, number>();
    const reduce = prefersReducedMotion();
    el.querySelectorAll<HTMLElement>('[data-flip]').forEach(node => {
      const key = node.dataset.flip ?? '';
      const y = node.offsetTop;
      now.set(key, y);
      const was = before.current.get(key);
      if (was === undefined || reduce || typeof node.animate !== 'function') return;
      const dy = was - y;
      if (Math.abs(dy) < 3) return;
      node.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], { duration: 480, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.15)' });
    });
    before.current = now;
  });
}

/** How long a card that was just done / passed stays where it is, so the child sees its stamp. */
const LINGER_MS = 1100;

function QuestsScreen({ props, close }: ScreenComponentProps<'quests'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const log = useSave((s, env) => (pid ? questLog(s, env, pid) : null), [pid]);
  const prog = useSave((s, env) => (pid ? dayProgress(s, env, pid) : null), [pid]);
  const gift = useSave((s, env) => (pid ? dailyGift(s, env, pid) : null), [pid]);
  const streak = useSave((s, env) => (pid ? streakInfo(s, env, pid) : null), [pid]);
  const own = useSave((s, env) => (pid ? ownTasks(s, env, pid) : null), [pid]);
  const narrow = useNarrow();

  // Open where there is something to do: tasks first, then lessons, then adventures (a new family has no
  // tasks yet, and an empty "Tareas" under a "0 de 2" header reads as a mistake).
  const [tab, setTab] = useState<TabId>(() => {
    if (props.tab) return props.tab;
    const save = app.game.store.get(), env = app.game.env();
    const l = pid ? questLog(save, env, pid) : null;
    if (!l || !pid) return 'life';
    if (l.life.some(r => !r.carried && r.quest.status === 'open')) return 'life';
    // the daily gift and "Mis metas" live on the first tab: it is not empty while either is there
    if (dailyGift(save, env, pid)?.claimed === false) return 'life';
    if (ownTasks(save, env, pid)?.allowed) return 'life';
    if (l.study.some(q => q.status === 'open')) return 'study';
    if (l.life.length === 0 && l.island.some(q => q.status === 'open')) return 'island';
    return 'life';
  });
  const [giftHold, setGiftHold] = useState(false);
  const [passing, setPassing] = useState<LifeQuest | null>(null);
  const [claimingDay, setClaimingDay] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newGoal, setNewGoal] = useState<TaskId | null>(null);
  const [removing, setRemoving] = useState<{ id: TaskId; title: string; repeat: 'today' | 'daily' | 'other' } | null>(null);
  const [lingering, setLingering] = useState<ReadonlySet<string>>(() => new Set());
  const footRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const offs = useRef(new Set<() => void>());
  const seen = useRef<Map<string, string> | null>(null);
  useFlip(bodyRef);

  useEffect(() => () => { timers.current.forEach(t => clearTimeout(t)); offs.current.forEach(off => off()); }, []);
  const later = (fn: () => void, ms: number): void => { timers.current.push(window.setTimeout(fn, ms)); };
  /** Run `fn` now, or once the shell's celebration moment (level up, ¡Día completo!…) has been dismissed, never on top of it. */
  const afterMoments = (fn: () => void): void => {
    if (!app.ui.get().moments.length) { fn(); return; }
    const off = app.ui.subscribe(s => { if (!s.moments.length) { off(); offs.current.delete(off); later(fn, 300); } });
    offs.current.add(off);
  };
  /** Keep a just-settled card in place for a moment, then let it sink to its section. */
  const linger = (id: string): void => {
    setLingering(prev => new Set(prev).add(id));
    later(() => setLingering(prev => { const n = new Set(prev); n.delete(id); return n; }), prefersReducedMotion() ? 400 : LINGER_MS);
  };

  // The list is built for an older day (the app was left open overnight): roll it.
  useEffect(() => { if (log?.stale) app.actions.tick(); }, [log?.stale]);
  // Keep the opened gift visible a moment ("¡Ya abriste tu regalo!"), then let it go.
  useEffect(() => {
    if (!giftHold) return;
    const t = setTimeout(() => setGiftHold(false), 2600);
    return () => clearTimeout(t);
  }, [giftHold]);

  // What the parents decided while this screen is open (they approve in the Zona de papás on top of it):
  // approved → the prize flies to the chips, "aún no" → a kind line and the task is open again.
  useEffect(() => {
    if (!log) return;
    const now = new Map(log.life.map(r => [r.quest.id, r.quest.status as string]));
    const prev = seen.current;
    seen.current = now;
    if (!prev) return;
    for (const r of log.life) {
      const was = prev.get(r.quest.id);
      if (was !== 'pending') continue;
      if (r.quest.status === 'done') {
        if (app.ui.top()?.id !== 'quests') continue;
        const from = centerOf(bodyRef.current?.querySelector(`[data-qid="${r.quest.id}"]`)) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        burstReward(from, r.quest.reward);
      } else if (r.quest.status === 'open') {
        toast({ text: 'Tus papás dicen: aún no. ¡Inténtalo otra vez!', icon: 'parent', tone: 'lilac', id: 'quest-again', duration: 4200 });
      }
    }
  }, [log]);

  if (!log || !prog || !profile) return null;

  const study = log.study;
  const activeTab: TabId = tab;
  const openLife = log.life.filter(r => !r.carried && r.quest.status === 'open').length;
  const openIsland = log.island.filter(q => q.status === 'open').length;
  const openStudy = study.filter(q => q.status === 'open').length;
  const tabs: TabItem<TabId>[] = [
    { id: 'life', label: narrow ? 'Tareas' : 'Tareas de hoy', icon: 'check', count: openLife || undefined },
    { id: 'island', label: 'Aventuras', icon: 'map', count: openIsland || undefined },
    // always there, lessons or not: a day without lessons says so kindly instead of hiding where they live
    { id: 'study', label: 'Estudio', icon: 'book', count: openStudy || undefined },
  ];
  const showGift = !!gift && !log.stale && (!gift.claimed || giftHold);

  // ── actions ──
  const complete = (q: LifeQuest | StudyQuest, el: Element | null): void => {
    const from = centerOf(el?.querySelector('.k-quest__primary') ?? el);
    const r = app.ok(app.actions.completeQuest(q.id));
    if (!r) return;
    linger(q.id);
    if (r.status === 'done') {
      const where = (): FxPoint | undefined => centerOf(bodyRef.current?.querySelector(`[data-qid="${q.id}"]`)) ?? from;
      if (app.ui.get().moments.length) afterMoments(() => burstReward(where(), q.reward)); else burstReward(from, q.reward);
    }
    // The shell's own moment (a level-up…) may already be celebrating: never pile confetti on top of it.
    if (r.dayCompleteReady) later(() => { if (!app.ui.get().moments.length) confetti({ origin: centerOf(footRef.current) ?? from, count: 60 }); }, 600);
  };
  const pass = (): void => {
    if (!passing) return;
    const id = passing.id;
    if (worked(app, app.actions.passQuest(id))) linger(id);
    setPassing(null);
  };
  const removeGoal = (): void => {
    const g = removing;
    setRemoving(null);
    if (!g) return;
    if (worked(app, app.actions.removeOwnTask(g.id))) toast({ text: 'Meta quitada', icon: 'flag', tone: 'lilac', id: 'goal-removed', duration: 2200 });
  };
  /** The goal just added: show the child where it landed. */
  const showNewGoal = (taskId: TaskId): void => {
    setNewGoal(taskId);
    later(() => setNewGoal(null), 1800);
    later(() => {
      const el = bodyRef.current?.querySelector(`[data-task="${taskId}"]`);
      if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }, 350);
  };
  const claimDay = (): void => {
    const from = centerOf(footRef.current?.querySelector('button') ?? footRef.current);
    setClaimingDay(true);
    const r = app.ok(app.actions.claimDayComplete());
    setClaimingDay(false);
    if (!r) return;
    // The shell shows its ¡Día completo! moment (confetti, trophy, the prize) right away. Our part comes
    // after the child dismisses it: the pearls and stars fly to the chips.
    if (!app.ui.get().moments.length) confetti({ origin: from, count: 90 });
    afterMoments(() => burstReward({ x: window.innerWidth / 2, y: window.innerHeight * 0.75 }, r));
  };

  // ── header summary ──
  const left = prog.total - prog.settled;
  // what the day's count is made of: home tasks, lessons, or both ("misiones")
  const lifeToday = log.life.filter(r => !r.carried).length, studyToday = study.length;
  const dayWord = lifeToday && studyToday ? 'misiones' : studyToday ? (prog.total === 1 ? 'lección' : 'lecciones') : (prog.total === 1 ? 'tarea' : 'tareas');
  const mood = prog.total === 0 ? '¡Día libre!'
    : prog.claimed ? '¡Día completo!'
    : prog.ready ? '¡Lo lograste!'
    : prog.settled === 0 ? '¡Empecemos el día!'
    : left === 1 ? '¡Te falta una!'
    : '¡Vas muy bien!';
  const summary = (
    <div class="s-quests__summary">
      <Ring value={prog.settled} max={Math.max(1, prog.total)} size={narrow ? 66 : 84} thickness={narrow ? 9 : 11} tone={prog.ready || prog.claimed ? 'honey' : 'leaf'} ariaLabel="Tareas de hoy" class="s-quests__ring">
        {prog.claimed ? <Icon name="trophy" size={36} /> : prog.total === 0 ? <Icon name="sun" size={36} /> : <span class="s-quests__ring-num t-num">{prog.settled}<small>/{prog.total}</small></span>}
      </Ring>
      <div class="s-quests__mood">
        <p class="s-quests__mood-title">{mood}</p>
        <p class="s-quests__mood-sub">
          {(prog.ready || prog.claimed) && study.some(q => q.status === 'open' && isBoostQuest(q)) ? 'Lo que queda es extra.' : prog.total ? `${prog.settled} de ${prog.total} ${dayWord}` : 'Hoy puedes jugar libre'}
        </p>
      </div>
      <div class="s-quests__chips">
        {streak && streak.current > 0 && (
          <Chip icon="streak" value={streak.current === 1 ? '1 día' : `${streak.current} días`} label="Racha" size="sm" tone="coral" class="s-quests__streak" />
        )}
        <Chip icon="pearl" value={profile.wallet.pearls} label="Perlas" size="sm" fxTarget="pearl" />
        <Chip icon="star" value={profile.wallet.stars} label="Estrellas" size="sm" fxTarget="star" />
      </div>
    </div>
  );

  const footer = prog.ready ? (
    <div class="s-quests__dayready" ref={footRef}>
      <span class="s-quests__dayready-medal" aria-hidden="true"><Icon name="trophy" size={44} /></span>
      <div class="s-quests__dayready-text">
        <strong>¡Día completo!</strong>
        <span>Tienes un premio esperando.</span>
      </div>
      <Button size="lg" icon="gift" onClick={claimDay} busy={claimingDay} sound="success" class="s-quests__dayready-btn">¡Reclamar!</Button>
    </div>
  ) : undefined;

  return (
    <Panel
      title="Mi día"
      icon="quests"
      iconTone="leaf"
      onClose={close}
      class="s-quests"
      tabs={
        <>
          {summary}
          <Tabs items={tabs} value={activeTab} onChange={setTab} label="Misiones" tone="leaf" idBase="s-quests" />
        </>
      }
      footer={footer}
    >
      <div class="s-quests__body" ref={bodyRef} role="tabpanel" id={`s-quests-panel-${activeTab}`} aria-labelledby={`s-quests-tab-${activeTab}`}>
        {activeTab === 'life' && (
          <>
            {showGift && gift && <DailyGiftCard info={gift} onClaimed={() => setGiftHold(true)} />}
            <LifeList rows={log.life} lingering={lingering} passesLeft={log.passesLeft} claimed={prog.claimed} ownOpen={prog.ownOpen} onDone={complete} onPass={setPassing}
              own={own} newGoal={newGoal} onAddGoal={() => setAdding(true)} onRemoveGoal={setRemoving}
              studyCount={study.length} onGoStudy={() => setTab('study')} />
          </>
        )}
        {activeTab === 'island' && <IslandList quests={log.island} here={profile.world.island} />}
        {activeTab === 'study' && <StudyList quests={study} />}
      </div>
      {own?.allowed && (
        <AddGoalSheet open={adding} onClose={() => setAdding(false)} info={own} have={own.tasks.map(t => t.task.title)} onAdded={showNewGoal} />
      )}
      <ConfirmDialog
        open={!!removing}
        title="¿Quitar esta meta?"
        icon="flag"
        iconTone="lilac"
        message={removing ? <>“{removing.title}” sale de tu día.{removing.repeat === 'daily' ? <><br />Tampoco vuelve mañana.</> : null}</> : null}
        confirmLabel="Quitar"
        cancelLabel="Mejor la dejo"
        confirmVariant="warn"
        onConfirm={removeGoal}
        onCancel={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={!!passing}
        title="¿Hoy no?"
        icon="moon"
        iconTone="lilac"
        message={passing ? <>“{passing.title}” se salta por hoy. No pasa nada.<br />{log.passesLeft === 1 ? 'Es tu último “Hoy no” de hoy.' : `Te quedan ${log.passesLeft} “Hoy no” para hoy.`}</> : null}
        confirmLabel="Hoy no"
        cancelLabel="¡La hago!"
        onConfirm={pass}
        onCancel={() => setPassing(null)}
      />
    </Panel>
  );
}

// ───────────── Tareas de hoy ─────────────

type OwnRow = OwnTasksInfo['tasks'][number];
type Entry =
  | { kind: 'head'; key: string; label: string; icon: IconName; tone: Tone; count: string }
  | { kind: 'card'; key: string; row: LifeRow; settled: boolean; fresh: boolean; mine?: OwnRow['repeat'] }
  | { kind: 'rest'; key: string; row: OwnRow }
  | { kind: 'add'; key: string; first: boolean };

/**
 * One flat list: what is still to do (by time of day), then the player's own goals (Mis metas, only for
 * players who may have them), then what waits for the parents, then what is done. Cards that were just
 * settled linger in the first part for a moment, then glide down.
 */
function layoutLife(rows: LifeRow[], lingering: ReadonlySet<string>, own: OwnTasksInfo | null, newGoal: TaskId | null): Entry[] {
  const out: Entry[] = [];
  const active = (r: LifeRow): boolean => r.quest.status === 'open' || lingering.has(r.quest.id);
  const separate = !!own?.allowed;
  const mine = separate ? rows.filter(r => r.quest.self) : [];
  const others = separate ? rows.filter(r => !r.quest.self) : rows;
  for (const g of GROUPS) {
    const all = others.filter(r => (g.id === 'carried' ? r.carried : !r.carried && r.timeOfDay === g.id));
    const todo = all.filter(active);
    if (!todo.length) continue;
    out.push({ kind: 'head', key: `h-${String(g.id)}`, label: g.label, icon: g.icon, tone: g.tone, count: `${all.filter(r => r.quest.status !== 'open').length}/${all.length}` });
    for (const r of todo) out.push({ kind: 'card', key: r.quest.id, row: r, settled: false, fresh: lingering.has(r.quest.id) });
  }
  if (own && separate) {
    const repeatOf = (r: LifeRow): OwnRow['repeat'] => own.tasks.find(t => t.task.id === r.quest.taskId)?.repeat ?? 'other';
    out.push({ kind: 'head', key: 'h-own', label: 'Mis metas', icon: 'flag', tone: 'lilac', count: `${own.active} de ${own.maxActive}` });
    const order = [...mine.filter(active), ...mine.filter(r => !active(r) && r.quest.status === 'pending'), ...mine.filter(r => !active(r) && r.quest.status !== 'pending')];
    for (const r of order) out.push({ kind: 'card', key: r.quest.id, row: r, settled: !active(r), fresh: lingering.has(r.quest.id) || r.quest.taskId === newGoal, mine: repeatOf(r) });
    for (const t of own.tasks) if (!t.quest && !mine.some(r => r.quest.taskId === t.task.id)) out.push({ kind: 'rest', key: `rest-${t.task.id}`, row: t });
    out.push({ kind: 'add', key: 'add-goal', first: !order.length && !own.tasks.length });
  }
  const waiting = others.filter(r => !active(r) && r.quest.status === 'pending');
  if (waiting.length) {
    out.push({ kind: 'head', key: 'h-wait', label: 'Esperando a papás', icon: 'clock', tone: 'honey', count: String(waiting.length) });
    for (const r of waiting) out.push({ kind: 'card', key: r.quest.id, row: r, settled: true, fresh: false });
  }
  const finished = others.filter(r => !active(r) && r.quest.status !== 'pending');
  if (finished.length) {
    out.push({ kind: 'head', key: 'h-done', label: '¡Ya hechas!', icon: 'check', tone: 'leaf', count: String(finished.length) });
    for (const r of finished) out.push({ kind: 'card', key: r.quest.id, row: r, settled: true, fresh: false });
  }
  return out;
}

function LifeList({ rows, lingering, passesLeft, claimed, ownOpen, onDone, onPass, own, newGoal, onAddGoal, onRemoveGoal, studyCount, onGoStudy }: {
  studyCount: number; onGoStudy: () => void;
  rows: LifeRow[]; lingering: ReadonlySet<string>; passesLeft: number; claimed: boolean; ownOpen: number;
  onDone: (q: LifeQuest, el: Element | null) => void; onPass: (q: LifeQuest) => void;
  own: OwnTasksInfo | null; newGoal: TaskId | null; onAddGoal: () => void; onRemoveGoal: (g: { id: TaskId; title: string; repeat: OwnRow['repeat'] }) => void;
}) {
  const app = useApp();
  if (!rows.length && !own?.allowed) {
    if (studyCount) {
      return (
        <EmptyState
          icon="book"
          title="Hoy no hay tareas de casa"
          text="¡Mira lo que puedes aprender hoy!"
          action={<Button variant="primary" icon="book" onClick={onGoStudy}>Ir a Estudio</Button>}
          class="s-quests__empty"
        />
      );
    }
    return (
      <EmptyState
        icon="parent"
        title="Aún no hay tareas"
        text="Pídeles a tus papás que pongan tus tareas en la Zona de papás. ¡Mientras, a jugar!"
        action={<Button variant="secondary" icon="parent" onClick={() => app.ui.open('parent', { page: 'tasks' })}>Zona de papás</Button>}
        class="s-quests__empty"
      />
    );
  }
  const entries = layoutLife(rows, lingering, own, newGoal);
  let n = 0;
  return (
    <>
      {claimed && (
        <div class="s-quests__alldone">
          <Icon name="trophy" size={40} />
          {ownOpen > 0
            ? <div><strong>¡Día completo!</strong><span>{ownOpen === 1 ? 'Tu meta sigue aquí, por si quieres hacerla.' : 'Tus metas siguen aquí, por si quieres hacerlas.'}</span></div>
            : <div><strong>¡Ya terminaste por hoy!</strong><span>Mañana hay más. Ahora, ¡a jugar en la isla!</span></div>}
        </div>
      )}
      <div class="s-quests__grid">
        {entries.map(e => {
          if (e.kind === 'head') {
            return (
              <h3 key={e.key} data-flip={e.key} class={cx('s-quests__group-title', `tone-${e.tone}`)}>
                <span class="s-quests__group-ico" aria-hidden="true"><Icon name={e.icon} size={26} /></span>
                {e.label}
                <span class="s-quests__group-count">{e.count}</span>
              </h3>
            );
          }
          if (e.kind === 'add') return own ? <AddGoalTile key={e.key} info={own} first={e.first} onOpen={onAddGoal} /> : null;
          if (e.kind === 'rest') {
            const t = e.row.task;
            return (
              <div key={e.key} data-flip={e.key} data-task={t.id} class="s-quests__rest">
                <span class="s-quests__rest-pic" aria-hidden="true"><Icon name={iconOr(t.icon, iconOr(t.category, 'otro'))} size={30} /></span>
                <span class="s-quests__rest-text"><b>{t.title}</b><span>Descansa por ahora</span></span>
              </div>
            );
          }
          return (
            <LifeCard key={`${e.key}:${e.settled ? 's' : 'a'}`} row={e.row} index={n++} settled={e.settled} fresh={e.fresh} passesLeft={passesLeft} onDone={onDone} onPass={onPass}
              mine={e.mine} onRemove={e.mine ? () => onRemoveGoal({ id: e.row.quest.taskId, title: e.row.quest.title, repeat: e.mine ?? 'other' }) : undefined} />
          );
        })}
      </div>
      {own?.allowed && !rows.length && (
        <p class="s-quests__hint"><Icon name="parent" size={28} /><span>Tus papás también pueden poner tareas aquí.</span></p>
      )}
    </>
  );
}

function LifeCard({ row, index, settled, fresh, passesLeft, onDone, onPass, mine, onRemove }: {
  row: LifeRow; index: number; settled: boolean; fresh: boolean; passesLeft: number;
  onDone: (q: LifeQuest, el: Element | null) => void; onPass: (q: LifeQuest) => void;
  /** Set for the player's own goals (Mis metas): how it repeats. */
  mine?: 'today' | 'daily' | 'other'; onRemove?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const read = useReader();
  const q = row.quest;
  const status = kitStatus(q.status);
  // A task that waits for the parents still shows its prize: say when it arrives, or the unchanged
  // wallet looks like missing pearls.
  const waits = q.status === 'pending' ? 'Tu premio llega cuando digan que sí' : undefined;
  const sub = mine ? (waits ?? `Mi meta · ${row.carried ? 'De otro día' : repeatText(mine)}`)
    : waits ?? (row.carried ? 'De otro día' : q.subtitle ?? (q.needsApproval && status === 'open' ? 'Tus papás lo revisan' : undefined));
  return (
    <div ref={ref} data-flip={q.id} data-qid={q.id} data-task={q.taskId} class={cx('s-quests__card', `is-${status}`, settled && 'is-settled', mine && 'is-own')} style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}>
      <QuestCard
        icon={iconOr(q.icon, iconOr(q.category, 'otro'))}
        tone={CATEGORY_TONE[q.category] ?? 'sky'}
        title={q.title}
        subtitle={sub}
        onSpeak={read(q.title, q.subtitle)}
        rewards={rewardChips(q.reward)}
        status={status}
        onPrimary={() => onDone(q, ref.current)}
        {...(mine
          ? { secondaryLabel: 'Quitar', onSecondary: onRemove }
          : { onSecondary: passesLeft > 0 ? () => onPass(q) : undefined })}
        class={cx(settled && status !== 'pending' && 's-quests__settled', fresh && 's-quests__pop')}
      />
    </div>
  );
}

// ───────────── Aventuras ─────────────

function IslandList({ quests, here }: { quests: IslandQuest[]; here: string }) {
  const app = useApp();
  const read = useReader();
  if (!quests.length) {
    return <><StoryCard /><EmptyState icon="map" title="Hoy no hay Aventuras" text="Vuelve mañana: siempre hay algo nuevo en la isla." class="s-quests__empty" /></>;
  }
  const islandName = (id: string) => app.game.data.islands.find(i => i.id === id)?.name ?? id;
  const done = quests.filter(q => q.status === 'done').length;
  const sorted = [...quests.filter(q => q.status === 'open'), ...quests.filter(q => q.status !== 'open')];
  return (
    <>
      <StoryCard />
      <p class="s-quests__hint">
        <Icon name="explore" size={28} />
        <span>Juega en la isla y se cumplen solitas.</span>
        <b class="s-quests__hint-count">{done}/{quests.length}</b>
      </p>
      <div class="s-quests__grid">
        {sorted.map((q, i) => {
          const away = q.island !== here;
          const status = kitStatus(q.status);
          const settled = status !== 'open';
          const photo = q.goal.type === 'photo'; // its button opens the camera right there
          return (
            <div key={q.id} class={cx('s-quests__card', `is-${status}`, settled && 'is-settled')} style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
              <QuestCard
                icon={iconOr(q.icon, 'explore')}
                tone={away ? 'sky' : 'leaf'}
                title={q.title}
                subtitle={away ? `En ${islandName(q.island)}. ${q.subtitle ?? ''}`.trim() : q.subtitle}
                onSpeak={read(q.title, away ? `En ${islandName(q.island)}. ${q.subtitle ?? ''}` : q.subtitle)}
                rewards={rewardChips(q.reward)}
                status={status}
                progress={status === 'open' && q.target > 1 ? { value: q.progress, max: q.target } : undefined}
                primaryLabel={away ? 'Volar' : photo ? 'Tomar foto' : '¡Vamos!'}
                primaryIcon={away ? 'balloon' : photo ? 'camera' : 'explore'}
                onPrimary={() => { if (away) app.ui.open('map'); else { app.ui.home(); if (photo) app.ui.open('photo', {}); } }}
                class={settled ? 's-quests__settled' : undefined}
              />
            </div>
          );
        })}
      </div>
    </>
  );
}

// ───────────── Estudio: quests/StudyList.tsx ─────────────

defineScreen({ id: 'quests', layout: 'full', ownsRewards: true, component: QuestsScreen });

/**
 * Mi día (`quests`, full): the kid's real day. Day ring + racha on top, the Regalo del día until it
 * is opened, then the tabs Tareas de hoy / Aventuras / Estudio, and the ¡Día completo! banner.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { dailyGift, dayProgress, questLog, streakInfo, type LifeRow } from '../../core/selectors';
import type { IslandQuest, LifeQuest, StudyQuest } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave } from '../app/context';
import {
  Button, Chip, ConfirmDialog, EmptyState, Icon, Panel, QuestCard, Ring, Tabs, confetti, cx, type IconName, type QuestStatus, type TabItem, type Tone,
} from '../kit';
import { DailyGiftCard } from './quests/DailyGift';
import { CATEGORY_TONE, burstReward, centerOf, iconOr, rewardChips } from './quests/shared';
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

function QuestsScreen({ props, close }: ScreenComponentProps<'quests'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const log = useSave((s, env) => (pid ? questLog(s, env, pid) : null), [pid]);
  const prog = useSave((s, env) => (pid ? dayProgress(s, env, pid) : null), [pid]);
  const gift = useSave((s, env) => (pid ? dailyGift(s, env, pid) : null), [pid]);
  const streak = useSave((s, env) => (pid ? streakInfo(s, env, pid) : null), [pid]);

  const [tab, setTab] = useState<TabId>(props.tab ?? 'life');
  const [giftHold, setGiftHold] = useState(false);
  const [passing, setPassing] = useState<LifeQuest | null>(null);
  const [claimingDay, setClaimingDay] = useState(false);
  const footRef = useRef<HTMLDivElement>(null);

  // The list is built for an older day (the app was left open overnight): roll it.
  useEffect(() => { if (log?.stale) app.actions.tick(); }, [log?.stale]);
  // Keep the opened gift visible a moment ("¡Ya abriste tu regalo!"), then let it go.
  useEffect(() => {
    if (!giftHold) return;
    const t = setTimeout(() => setGiftHold(false), 2600);
    return () => clearTimeout(t);
  }, [giftHold]);

  if (!log || !prog || !profile) return null;

  const study = log.study;
  const activeTab: TabId = tab === 'study' && !study.length ? 'life' : tab;
  const openLife = log.life.filter(r => !r.carried && r.quest.status === 'open').length;
  const openIsland = log.island.filter(q => q.status === 'open').length;
  const openStudy = study.filter(q => q.status === 'open').length;
  const tabs: TabItem<TabId>[] = [
    { id: 'life', label: 'Tareas de hoy', icon: 'check', count: openLife || undefined },
    { id: 'island', label: 'Aventuras', icon: 'map', count: openIsland || undefined },
    ...(study.length ? [{ id: 'study' as const, label: 'Estudio', icon: 'book' as const, count: openStudy || undefined }] : []),
  ];
  const showGift = !!gift && !log.stale && (!gift.claimed || giftHold);

  // ── actions ──
  const complete = (q: LifeQuest | StudyQuest, el: Element | null): void => {
    const from = centerOf(el?.querySelector('.k-quest__primary') ?? el);
    const r = app.ok(app.actions.completeQuest(q.id));
    if (!r) return;
    if (r.status === 'done') burstReward(from, q.reward);
    if (r.dayCompleteReady) setTimeout(() => confetti({ origin: centerOf(footRef.current) ?? from, count: 60 }), 500);
  };
  const pass = (): void => {
    if (!passing) return;
    app.ok(app.actions.passQuest(passing.id));
    setPassing(null);
  };
  const claimDay = (): void => {
    const from = centerOf(footRef.current?.querySelector('button') ?? footRef.current);
    setClaimingDay(true);
    const r = app.ok(app.actions.claimDayComplete());
    setClaimingDay(false);
    if (!r) return;
    confetti({ origin: from, count: 120 });
    burstReward(from, r);
  };

  // ── header summary ──
  const narrow = typeof window !== 'undefined' && window.innerWidth < 700;
  const left = prog.total - prog.settled;
  const mood = prog.total === 0 ? 'Aún no hay tareas'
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
          {prog.total ? `${prog.settled} de ${prog.total} tareas` : 'Hoy puedes jugar libre'}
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
      <div class="s-quests__body" role="tabpanel" id={`s-quests-panel-${activeTab}`} aria-labelledby={`s-quests-tab-${activeTab}`}>
        {activeTab === 'life' && (
          <>
            {showGift && gift && <DailyGiftCard info={gift} onClaimed={() => setGiftHold(true)} />}
            <LifeList rows={log.life} passesLeft={log.passesLeft} claimed={prog.claimed} onDone={complete} onPass={setPassing} />
          </>
        )}
        {activeTab === 'island' && <IslandList quests={log.island} here={profile.world.island} />}
        {activeTab === 'study' && <StudyList quests={study} />}
      </div>
      <ConfirmDialog
        open={!!passing}
        title="¿Hoy no?"
        icon="moon"
        iconTone="lilac"
        message={passing ? <>“{passing.title}” se queda para otro día. No pasa nada.<br />{log.passesLeft === 1 ? 'Es tu último “Hoy no” de hoy.' : `Te quedan ${log.passesLeft} “Hoy no” para hoy.`}</> : null}
        confirmLabel="Hoy no"
        cancelLabel="¡La hago!"
        onConfirm={pass}
        onCancel={() => setPassing(null)}
      />
    </Panel>
  );
}

// ───────────── Tareas de hoy ─────────────

function LifeList({ rows, passesLeft, claimed, onDone, onPass }: {
  rows: LifeRow[]; passesLeft: number; claimed: boolean;
  onDone: (q: LifeQuest, el: Element | null) => void; onPass: (q: LifeQuest) => void;
}) {
  const app = useApp();
  if (!rows.length) {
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
  let n = 0;
  return (
    <>
      {claimed && (
        <div class="s-quests__alldone">
          <Icon name="trophy" size={40} />
          <div><strong>¡Ya terminaste por hoy!</strong><span>Mañana hay más. Ahora, ¡a jugar en la isla!</span></div>
        </div>
      )}
      {GROUPS.map(g => {
        const list = rows.filter(r => (g.id === 'carried' ? r.carried : !r.carried && r.timeOfDay === g.id));
        if (!list.length) return null;
        const done = list.filter(r => r.quest.status !== 'open').length;
        return (
          <section key={String(g.id)} class="s-quests__group" aria-label={g.label}>
            <h3 class={cx('s-quests__group-title', `tone-${g.tone}`)}>
              <span class="s-quests__group-ico" aria-hidden="true"><Icon name={g.icon} size={26} /></span>
              {g.label}
              <span class="s-quests__group-count">{done}/{list.length}</span>
            </h3>
            <div class="s-quests__grid">
              {list.map(r => (
                <LifeCard key={r.quest.id} row={r} index={n++} passesLeft={passesLeft} onDone={onDone} onPass={onPass} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

function LifeCard({ row, index, passesLeft, onDone, onPass }: {
  row: LifeRow; index: number; passesLeft: number;
  onDone: (q: LifeQuest, el: Element | null) => void; onPass: (q: LifeQuest) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const q = row.quest;
  const status = kitStatus(q.status);
  const sub = row.carried ? 'De otro día' : q.subtitle ?? (q.needsApproval && status === 'open' ? 'Tus papás lo revisan' : undefined);
  return (
    <div ref={ref} class={cx('s-quests__card', `is-${status}`)} style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}>
      <QuestCard
        icon={iconOr(q.icon, iconOr(q.category, 'otro'))}
        tone={CATEGORY_TONE[q.category] ?? 'sky'}
        title={q.title}
        subtitle={sub}
        rewards={rewardChips(q.reward)}
        status={status}
        onPrimary={() => onDone(q, ref.current)}
        onSecondary={() => onPass(q)}
        secondaryLabel={passesLeft > 0 ? `Hoy no (${passesLeft})` : 'Hoy no'}
        secondaryDisabled={passesLeft <= 0}
      />
    </div>
  );
}

// ───────────── Aventuras ─────────────

function IslandList({ quests, here }: { quests: IslandQuest[]; here: string }) {
  const app = useApp();
  if (!quests.length) {
    return <EmptyState icon="map" title="Hoy no hay Aventuras" text="Vuelve mañana: siempre hay algo nuevo en la isla." class="s-quests__empty" />;
  }
  const islandName = (id: string) => app.game.data.islands.find(i => i.id === id)?.name ?? id;
  const done = quests.filter(q => q.status === 'done').length;
  return (
    <>
      <p class="s-quests__hint">
        <Icon name="explore" size={28} />
        <span>Juega en la isla y se cumplen solitas.</span>
        <b class="s-quests__hint-count">{done}/{quests.length}</b>
      </p>
      <div class="s-quests__grid">
        {quests.map((q, i) => {
          const away = q.island !== here;
          const status = kitStatus(q.status);
          return (
            <div key={q.id} class={cx('s-quests__card', `is-${status}`)} style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
              <QuestCard
                icon={iconOr(q.icon, 'explore')}
                tone={away ? 'sky' : 'leaf'}
                title={q.title}
                subtitle={away ? `En ${islandName(q.island)}. ${q.subtitle ?? ''}`.trim() : q.subtitle}
                rewards={rewardChips(q.reward)}
                status={status}
                progress={status === 'open' && q.target > 1 ? { value: q.progress, max: q.target } : undefined}
                primaryLabel={away ? 'Volar' : '¡Vamos!'}
                primaryIcon={away ? 'balloon' : 'explore'}
                onPrimary={() => (away ? app.ui.open('map') : app.ui.home())}
              />
            </div>
          );
        })}
      </div>
    </>
  );
}

// ───────────── Estudio ─────────────

function StudyList({ quests }: { quests: StudyQuest[] }) {
  const app = useApp();
  return (
    <div class="s-quests__grid">
      {quests.map((q, i) => {
        const teacher = app.game.data.npcs[q.npc]?.name;
        const status = kitStatus(q.status);
        return (
          <div key={q.id} class={cx('s-quests__card', `is-${status}`)} style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
            <QuestCard
              icon={iconOr(q.icon, iconOr(q.subject, 'book'))}
              tone="sky"
              title={q.title}
              subtitle={q.subtitle ?? (teacher ? `Con ${teacher}` : undefined)}
              rewards={rewardChips(q.reward)}
              status={status}
              primaryLabel="¡Vamos!"
              primaryIcon="explore"
              onPrimary={() => app.ui.home()}
            />
          </div>
        );
      })}
    </div>
  );
}

defineScreen({ id: 'quests', layout: 'full', component: QuestsScreen });

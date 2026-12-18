/**
 * Mis metas (older players, play style 'grande'): the "Agregar una meta" tile at the end of their
 * goals and the sheet that makes adding one feel like picking a toy, not filling in a form:
 *   1. big picture tiles with ideas (or "Escribir la mía" with a short text field and a picture),
 *   2. when (solo hoy / todos los días), at what time of day and how big, then "¡Listo!".
 * Every rule (limits, cleaning the text, approval) lives in the core: `ownTasks` says what is
 * possible, `addOwnTask` / `removeOwnTask` do it. Nothing here decides anything.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { cleanText } from '../../../core/common';
import type { OwnTasksInfo } from '../../../core/selectors';
import type { TaskCategory } from '../../../core/types';
import { useApp } from '../../app/context';
import { Button, Icon, Sheet, TextField, confetti, cx, uiSound, type IconName } from '../../kit';
import { CATEGORY_TONE, rewardChips } from './shared';
import { EFFORT_CHOICES, GOAL_IDEAS, OWN_ICONS, PARTS, REPEATS, type GoalIdea, type Part, type Repeat } from './goalIdeas';

const norm = (s: string): string => s.trim().toLocaleLowerCase('es-MX');

/** Why a goal cannot be added right now, in kind words (null = it can). */
export function limitText(info: OwnTasksInfo): string | null {
  if (info.canAdd) return null;
  if (info.active >= info.maxActive) return `Ya tienes ${info.maxActive} metas. Quita una para poner otra.`;
  return `Hoy ya pusiste ${info.maxPerDay} metas. ¡Mañana puedes poner más!`;
}

// ───────────── the tile at the end of Mis metas ─────────────

export function AddGoalTile({ info, first, onOpen }: { info: OwnTasksInfo; first: boolean; onOpen: () => void }) {
  const limit = limitText(info);
  const [shake, setShake] = useState(false);
  const press = (): void => {
    if (!limit) { onOpen(); return; }
    uiSound('error');
    setShake(true);
    setTimeout(() => setShake(false), 480);
  };
  return (
    <div class="s-quests__addgoal-wrap" data-flip="add-goal">
      <button
        type="button"
        class={cx('s-quests__addgoal', limit && 'is-locked', shake && 'is-shake', first && 'is-first')}
        aria-disabled={limit ? 'true' : undefined}
        onClick={press}
      >
        <span class="s-quests__addgoal-medal" aria-hidden="true"><Icon name={limit ? 'lock' : 'plus'} size={34} /></span>
        <span class="s-quests__addgoal-text">
          <strong>Agregar una meta</strong>
          <span>{limit ?? (first ? 'Tú decides qué quieres lograr. ¡Pon la primera!' : 'Algo que tú quieres lograr hoy.')}</span>
        </span>
      </button>
    </div>
  );
}

// ───────────── the sheet ─────────────

interface Draft {
  title: string;
  icon: IconName;
  category: TaskCategory;
  effort: 1 | 2 | 3;
  part: Part;
  repeat: Repeat;
}
const BLANK: Draft = { title: '', icon: 'star', category: 'otro', effort: 2, part: 'any', repeat: 'today' };
type Step = 'pick' | 'write' | 'when';

export function AddGoalSheet({ open, onClose, info, have, onAdded }: {
  open: boolean; onClose: () => void; info: OwnTasksInfo; have: string[]; onAdded: (taskId: string) => void;
}) {
  const app = useApp();
  const [step, setStep] = useState<Step>('pick');
  const [d, setD] = useState<Draft>(BLANK);
  const [busy, setBusy] = useState(false);
  const wasOpen = useRef(false);

  // every time it opens it starts from the ideas
  useEffect(() => {
    if (open && !wasOpen.current) { setStep('pick'); setD(BLANK); setBusy(false); }
    wasOpen.current = open;
  }, [open]);

  const clean = cleanText(d.title, CONFIG.limits.taskTitleMax);
  const taken = (title: string): boolean => have.some(t => norm(t) === norm(title));

  const pickIdea = (g: GoalIdea): void => {
    setD({ title: g.title, icon: g.icon, category: g.category, effort: g.effort, part: g.timeOfDay ?? 'any', repeat: 'today' });
    setStep('when');
  };
  const goWrite = (): void => { setD(x => ({ ...BLANK, title: x.title, icon: x.icon, category: x.category })); setStep('write'); };
  const toWhen = (): void => { if (!clean) { uiSound('error'); return; } setStep('when'); };

  const add = (): void => {
    if (busy) return;
    setBusy(true);
    const r = app.ok(app.actions.addOwnTask({
      title: clean, effort: d.effort, repeat: d.repeat, icon: d.icon, category: d.category,
      ...(d.part === 'any' ? {} : { timeOfDay: d.part }),
    }));
    setBusy(false);
    if (!r) return;
    confetti({ count: 40 });
    onAdded(r.id);
    onClose();
  };

  const title = step === 'pick' ? 'Agregar una meta' : step === 'write' ? 'Escribe tu meta' : 'Tu meta';
  const reward = rewardChips(CONFIG.lifeReward[d.effort]).filter(c => c.icon !== 'xp');
  const needsOk = info.needsApproval;

  const dupe = step === 'write' && !!clean && taken(clean);
  const footer = step === 'write' ? (
    <Button variant="primary" size="lg" iconRight="next" block disabled={!clean || dupe} onClick={toWhen}>Siguiente</Button>
  ) : step === 'when' ? (
    <div class="s-quests-goal__foot">
      {/* what happens after ¡Listo! stays in sight: the child never has to scroll to find out */}
      <p class={cx('s-quests-goal__next', needsOk && 'is-wait')}>
        <Icon name={needsOk ? 'parent' : 'sparkle'} size={28} />
        <span>{needsOk ? 'Tus papás la verán. Cuando la hagas, ellos dicen que sí y llega tu premio.' : 'Cuando la hagas, tu premio llega al momento.'}</span>
      </p>
      <Button variant="good" size="lg" icon="check" block busy={busy} onClick={add} sound="success">¡Listo!</Button>
    </div>
  ) : undefined;

  return (
    <Sheet open={open} onClose={onClose} title={title} icon="flag" iconTone="lilac" size="md" class="s-quests-goal" footer={footer}>
      {step === 'pick' && (
        <div class="s-quests-goal__body">
          <p class="s-quests-goal__lead">¿Qué quieres lograr? Toca una idea.</p>
          <div class="s-quests-goal__ideas">
            {GOAL_IDEAS.map(g => {
              const got = taken(g.title);
              return (
                <button key={g.id} type="button" class={cx('s-quests-goal__idea', `tone-${CATEGORY_TONE[g.category] ?? 'sky'}`, got && 'is-have')}
                  disabled={got} onClick={() => { uiSound('tap'); pickIdea(g); }} aria-label={got ? `${g.title}: ya la tienes` : g.title}>
                  <span class="s-quests-goal__idea-pic"><Icon name={g.icon} size={44} /></span>
                  <span class="s-quests-goal__idea-text">{g.title}</span>
                  {got && <span class="s-quests-goal__idea-have"><Icon name="check" size={18} mono />Ya la tienes</span>}
                </button>
              );
            })}
            <button type="button" class="s-quests-goal__idea is-own tone-lilac" onClick={() => { uiSound('tap'); goWrite(); }}>
              <span class="s-quests-goal__idea-pic"><Icon name="edit" size={44} /></span>
              <span class="s-quests-goal__idea-text">Escribir la mía</span>
            </button>
          </div>
        </div>
      )}

      {step === 'write' && (
        <div class="s-quests-goal__body">
          <TextField
            label="Mi meta"
            value={d.title}
            onInput={v => setD(x => ({ ...x, title: v }))}
            placeholder="Por ejemplo: Terminar mi libro"
            maxLength={CONFIG.limits.taskTitleMax}
            showCount
            autoFocus
            icon="edit"
            onEnter={() => { if (!dupe) toWhen(); }}
            error={dupe ? 'Ya tienes esa meta. ¡Prueba con otra!' : undefined}
          />
          <div class="s-quests-goal__group" role="radiogroup" aria-label="Un dibujo para tu meta">
            <span class="s-quests-goal__label">Un dibujo para tu meta</span>
            <div class="s-quests-goal__icons">
              {OWN_ICONS.map(o => (
                <button key={o.icon} type="button" role="radio" aria-checked={d.icon === o.icon} aria-label={o.label}
                  class={cx('s-quests-goal__icon', d.icon === o.icon && 'is-on')}
                  onClick={() => { uiSound('tap'); setD(x => ({ ...x, icon: o.icon, category: o.category })); }}>
                  <Icon name={o.icon} size={36} />
                </button>
              ))}
            </div>
          </div>
          <button type="button" class="s-quests-goal__back" onClick={() => setStep('pick')}><Icon name="back" size={22} mono />Ver las ideas</button>
        </div>
      )}

      {step === 'when' && (
        <div class="s-quests-goal__body">
          <div class={cx('s-quests-goal__mine', `tone-${CATEGORY_TONE[d.category] ?? 'sky'}`)}>
            <span class="s-quests-goal__mine-pic"><Icon name={d.icon} size={46} /></span>
            <span class="s-quests-goal__mine-text">
              <b>{clean}</b>
              <span class="s-quests-goal__reward" aria-label="Premio">
                {reward.map(c => <i key={c.icon}><Icon name={c.icon} size={22} />{c.amount}</i>)}
              </span>
            </span>
            <button type="button" class="s-quests-goal__change" onClick={() => setStep(d.title && !GOAL_IDEAS.some(g => g.title === d.title) ? 'write' : 'pick')}>Cambiar</button>
          </div>

          <Pick label="¿Cuándo?" value={d.repeat} onChange={v => setD(x => ({ ...x, repeat: v }))}
            options={REPEATS.map(r => ({ value: r.value, label: r.label, icon: r.icon, hint: r.hint }))} cols={2} />
          <Pick label="¿A qué hora?" value={d.part} onChange={v => setD(x => ({ ...x, part: v }))}
            options={PARTS.map(p => ({ value: p.value, label: p.label, icon: p.icon }))} cols={4} small />
          <Pick label="¿Qué tan grande es?" value={d.effort} onChange={v => setD(x => ({ ...x, effort: v }))}
            options={EFFORT_CHOICES.map(e => ({ value: e.value, label: e.label, hint: e.hint, dots: e.value }))} cols={3} />
        </div>
      )}
    </Sheet>
  );
}

/** A row of big radio chips (picture, word and optional effort dots). */
function Pick<T extends string | number>({ label, value, onChange, options, cols, small }: {
  label: string; value: T; onChange: (v: T) => void; cols: number; small?: boolean;
  options: { value: T; label: string; icon?: IconName; hint?: string; dots?: number }[];
}) {
  return (
    <div class="s-quests-goal__group" role="radiogroup" aria-label={label}>
      <span class="s-quests-goal__label">{label}</span>
      <div class="s-quests-goal__picks" style={{ '--cols': cols } as Record<string, number>}>
        {options.map(o => (
          <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value}
            class={cx('s-quests-goal__pick', value === o.value && 'is-on', small && 'is-small')}
            onClick={() => { uiSound('tap'); onChange(o.value); }}>
            {o.icon && <Icon name={o.icon} size={small ? 28 : 34} />}
            {o.dots ? <span class="s-quests-goal__dots" aria-hidden="true">{[1, 2, 3].map(n => <i key={n} class={cx(n <= (o.dots ?? 0) && 'is-on')} />)}</span> : null}
            <span class="s-quests-goal__pick-label">{o.label}</span>
            {o.hint && <span class="s-quests-goal__pick-hint">{o.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

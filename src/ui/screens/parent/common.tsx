/**
 * Zona de papás: small shared pieces (sections, choice chips, child portraits, a multi-line field)
 * and the labels the pages share (categories, times of day, schedules, rewards).
 */
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { drawnOutfit } from '../../../core/dye';
import type { DayKey, ProfileId, TaskCategory, TaskDef, TaskSchedule } from '../../../core/types';
import { addDays, diffDays } from '../../../core/util/time';
import type { TaskTemplate } from '../../../data/schema';
import { useSave, useThumb, type App } from '../../app/context';
import { AvatarFrame, Icon, cx, formatNumber, isIconName, toast, uiSound, type IconName, type Tone } from '../../kit';

/** The parent pages, in menu order. `study` and `players` have no deep-link id in the contract. */
export type ParentPage = 'home' | 'tasks' | 'study' | 'approvals' | 'premios' | 'letters' | 'players' | 'family' | 'options' | 'backup';

/** What a page should do on arrival (e.g. Inicio → "Nueva tarea" opens the editor). */
export interface PageIntent {
  key: number; newTask?: boolean; ideas?: boolean; newPremio?: boolean; letterTo?: string;
  /** Cartas: straight to "Estrellas extra" (of one child, or the whole list). */
  stars?: string | true;
  /** Cartas: straight to "Regalo sorpresa". */
  surprise?: boolean;
}

export type Go = (page: ParentPage, intent?: Omit<PageIntent, 'key'>) => void;

/** A safe icon name (unknown ids from old saves or the remote feed fall back to a star). */
export const icon = (name: string | undefined, fallback: IconName = 'star'): IconName => (name && isIconName(name) ? name : fallback);

/**
 * The Zona de papás' own light feedback: one toast at a time (a new one replaces the last) and short,
 * so it never sits for long over the section tabs.
 */
export const notify = (o: { text: string; icon?: IconName; tone?: Tone }): void => { toast({ duration: 2200, ...o, id: 'parent' }); };

// ───────────── labels ─────────────

export const CATEGORIES: { value: TaskCategory; label: string; icon: IconName }[] = [
  { value: 'hogar', label: 'Casa', icon: 'hogar' },
  { value: 'cuerpo', label: 'Cuerpo y salud', icon: 'cuerpo' },
  { value: 'lectura', label: 'Lectura', icon: 'lectura' },
  { value: 'estudio', label: 'Estudio', icon: 'estudio' },
  { value: 'familia', label: 'Familia', icon: 'familia' },
  { value: 'creatividad', label: 'Creatividad', icon: 'creatividad' },
  { value: 'habito', label: 'Hábitos', icon: 'habito' },
  { value: 'otro', label: 'Otro', icon: 'otro' },
];
export const categoryLabel = (c: TaskCategory): string => CATEGORIES.find(x => x.value === c)?.label ?? 'Otro';

export type Tod = NonNullable<TaskDef['timeOfDay']> | 'any';
export const TIMES: { value: Tod; label: string; icon: IconName; tone: Tone }[] = [
  { value: 'manana', label: 'Mañana', icon: 'sun', tone: 'honey' },
  { value: 'tarde', label: 'Tarde', icon: 'cloud', tone: 'peach' },
  { value: 'noche', label: 'Noche', icon: 'moon', tone: 'lilac' },
  { value: 'any', label: 'A cualquier hora', icon: 'clock', tone: 'sky' },
];

/** Icons a parent can pick for a task (the ones the routines use first). */
export const TASK_ICONS: IconName[] = [
  'bed', 'tooth', 'shower', 'clothes', 'broom', 'trashbin', 'dish', 'plate', 'book', 'pencil', 'backpack', 'note',
  'ingles', 'mate', 'espanol', 'ciencias', 'paw', 'water', 'tree', 'apple', 'glass', 'ball', 'bike', 'music',
  'piano', 'paint', 'puzzle', 'dice', 'hug', 'heart', 'phone', 'tv', 'sleep', 'pray', 'hand', 'star',
];

/** Icons for a Premio. */
export const COUPON_ICONS: IconName[] = [
  'gift', 'play', 'tv', 'moon', 'tree', 'plate', 'apple', 'ball', 'bike', 'paint', 'music', 'dice',
  'puzzle', 'book', 'camera', 'balloon', 'crown', 'heart', 'star', 'sun',
];

/** Monday first, as Mexican calendars show it. */
export const WEEKDAYS: { day: number; short: string; long: string }[] = [
  { day: 1, short: 'L', long: 'lunes' },
  { day: 2, short: 'M', long: 'martes' },
  { day: 3, short: 'M', long: 'miércoles' },
  { day: 4, short: 'J', long: 'jueves' },
  { day: 5, short: 'V', long: 'viernes' },
  { day: 6, short: 'S', long: 'sábado' },
  { day: 0, short: 'D', long: 'domingo' },
];
const SHORT_DAY = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "18 dic" from a day key. */
export function shortDate(day: DayKey): string {
  const [, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS[(m || 1) - 1]}`;
}

/** "Hoy", "Mañana", "Ayer", "Hace 3 días", or "18 dic". */
export function relativeDay(day: DayKey, today: DayKey): string {
  const n = diffDays(today, day);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Ayer';
  if (n < 0 && n > -7) return `Hace ${-n} días`;
  return shortDate(day);
}

export function scheduleText(s: TaskSchedule, today: DayKey): string {
  if (s.kind === 'daily') return 'Todos los días';
  if (s.kind === 'once') {
    const rel = relativeDay(s.day, today);
    return rel === 'Hoy' || rel === 'Mañana' ? `Solo ${rel.toLowerCase()}` : `Solo el ${shortDate(s.day)}`;
  }
  const days = [...new Set(s.weekdays)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const key = days.join(',');
  if (key === '1,2,3,4,5') return 'Lunes a viernes';
  if (key === '6,0') return 'Fines de semana';
  if (days.length === 7) return 'Todos los días';
  return days.map(d => SHORT_DAY[d]).join(', ');
}

export const lifeReward = (effort: 1 | 2 | 3) => CONFIG.lifeReward[effort];

export const EFFORTS: { value: 1 | 2 | 3; label: string; hint: string }[] = [
  { value: 1, label: 'Rápida', hint: 'Unos minutos' },
  { value: 2, label: 'Normal', hint: 'Un rato' },
  { value: 3, label: 'Grande', hint: 'Mucho esfuerzo' },
];

/** "8 perlas · 1 estrella" as pictures. */
export function RewardLine({ pearls, stars, class: cls }: { pearls?: number; stars?: number; class?: string }) {
  return (
    <span class={cx('s-parent__reward', cls)}>
      {pearls ? <span><Icon name="pearl" size={20} />{formatNumber(pearls)}</span> : null}
      {stars ? <span><Icon name="star" size={20} />{formatNumber(stars)}</span> : null}
    </span>
  );
}

// ───────────── layout pieces ─────────────

export function Section({ title, icon: ic, tone = 'lilac', extra, children, class: cls }: {
  title: string; icon?: IconName; tone?: Tone; extra?: ComponentChildren; children?: ComponentChildren; class?: string;
}) {
  return (
    <section class={cx('s-parent__section', cls)}>
      <header class="s-parent__section-head">
        {ic && <span class={cx('s-parent__section-medal', `tone-${tone}`)} aria-hidden="true"><Icon name={ic} size={26} /></span>}
        <h3 class="s-parent__section-title">{title}</h3>
        {extra && <div class="s-parent__section-extra">{extra}</div>}
      </header>
      {children}
    </section>
  );
}

/** A friendly note block (info / warn / good). */
export function Note({ icon: ic = 'info', tone = 'sky', children, actions, class: cls }: {
  icon?: IconName; tone?: Tone; children: ComponentChildren; actions?: ComponentChildren; class?: string;
}) {
  return (
    <div class={cx('s-parent__note', `tone-${tone}`, cls)}>
      <div class="s-parent__note-row">
        <Icon name={ic} size={26} />
        <div class="s-parent__note-text">{children}</div>
      </div>
      {actions && <div class="s-parent__note-actions">{actions}</div>}
    </div>
  );
}

export interface ChoiceOption<T> { value: T; label: string; icon?: IconName; hint?: string; tone?: Tone; disabled?: boolean }

/**
 * Big touch-friendly option chips (wrap to as many rows as needed). `multi` turns them into
 * independent toggles (checkboxes); otherwise one is picked (radio).
 */
export function Choices<T extends string | number>({ label, options, value, onChange, multi, cols, size = 'md', class: cls, hideLabel }: {
  label: string;
  options: ChoiceOption<T>[];
  value: T | T[];
  onChange: (v: T) => void;
  multi?: boolean;
  /** Fixed number of equal columns (default: wrap by content). */
  cols?: number;
  size?: 'sm' | 'md';
  hideLabel?: boolean;
  class?: string;
}) {
  const id = useId();
  const on = (v: T): boolean => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <div class={cx('s-parent__choices', cls)}>
      <span class={cx('k-field__label', hideLabel && 'u-sr-only')} id={`${id}-l`}>{label}</span>
      <div
        class={cx('s-parent__choice-row', `is-${size}`, cols && 'is-grid')}
        style={cols ? { '--cols': cols } as Record<string, number> : undefined}
        role={multi ? 'group' : 'radiogroup'}
        aria-labelledby={`${id}-l`}
      >
        {options.map(o => (
          <button
            key={String(o.value)}
            type="button"
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={on(o.value)}
            disabled={o.disabled}
            class={cx('s-parent__choice', on(o.value) && 'is-on', `tone-${o.tone ?? 'leaf'}`)}
            onClick={() => { uiSound(multi ? 'toggle' : 'tap'); onChange(o.value); }}
          >
            {o.icon && <Icon name={o.icon} size={size === 'sm' ? 24 : 28} />}
            <span class="s-parent__choice-text">
              <span class="s-parent__choice-label">{o.label}</span>
              {o.hint && <span class="s-parent__choice-hint">{o.hint}</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Multi-line text box dressed like the kit TextField (the kit has no textarea). */
export function TextArea({ label, value, onInput, placeholder, maxLength, rows = 4, hint, mono, readOnly, class: cls, onFocus }: {
  label: string; value: string; onInput?: (v: string) => void; placeholder?: string; maxLength?: number; rows?: number;
  hint?: string; mono?: boolean; readOnly?: boolean; class?: string; onFocus?: (el: HTMLTextAreaElement) => void;
}) {
  const id = useId();
  return (
    <div class={cx('k-field s-parent__area', mono && 'is-mono', cls)}>
      <label class="k-field__label" for={id}>{label}</label>
      <div class="k-field__box">
        <textarea
          id={id}
          class="k-field__input s-parent__area-input"
          value={value}
          rows={rows}
          placeholder={placeholder}
          maxLength={maxLength}
          readOnly={readOnly}
          spellcheck={!mono}
          autoComplete="off"
          autoCapitalize={mono ? 'off' : 'sentences'}
          onInput={e => onInput?.(e.currentTarget.value)}
          onFocus={e => onFocus?.(e.currentTarget)}
        />
      </div>
      {(hint || maxLength) && (
        <div class="k-field__under">
          {hint ? <span class="k-field__hint">{hint}</span> : <span />}
          {maxLength && !readOnly ? <span class="k-field__count" aria-hidden="true">{value.length}/{maxLength}</span> : null}
        </div>
      )}
    </div>
  );
}

/** A child's round portrait (bust thumbnail rendered by the engine; their initial while it renders). */
export function ChildAvatar({ pid, size = 64, level, class: cls }: { pid: ProfileId; size?: number; level?: number; class?: string }) {
  const p = useSave(save => save.profiles[pid] ?? null, [pid]);
  const thumb = useThumb(p ? { kind: 'avatar', avatar: p.avatar, outfit: drawnOutfit(p, p.outfit), pose: 'bust', size: 192 } : null);
  if (!p) return null;
  return (
    <AvatarFrame src={thumb} label={p.name} size={size} level={level} tone="lilac" class={cls}>
      {!thumb && <span class="s-parent__initial" style={{ fontSize: `${Math.round(size * 0.42)}px` }}>{p.name.slice(0, 1).toUpperCase()}</span>}
    </AvatarFrame>
  );
}

// ───────────── adding templates for one child or everyone ─────────────

/** Who an "add" button is for: everyone or one child. */
export type Target = 'all' | ProfileId;

const normTitle = (s: string): string => s.trim().toLowerCase();
/** The family task that matches a template (same title; same time of day when `withTime`). */
export const matchTask = (tasks: TaskDef[], tpl: TaskTemplate, withTime: boolean): TaskDef | undefined =>
  tasks.find(t => normTitle(t.title) === normTitle(tpl.title) && (!withTime || (t.timeOfDay ?? null) === (tpl.timeOfDay ?? null)));

/** Does this task already reach `target`? */
export const reaches = (t: TaskDef, target: Target, kids: ProfileId[]): boolean =>
  t.assignees === 'all' || (target === 'all' ? kids.every(k => (t.assignees as ProfileId[]).includes(k)) : t.assignees.includes(target));

/** Is the template already on the list for `target`? */
export const hasFor = (tasks: TaskDef[], tpl: TaskTemplate, withTime: boolean, target: Target, kids: ProfileId[]): boolean => {
  const t = matchTask(tasks, tpl, withTime);
  return !!t && reaches(t, target, kids);
};

/**
 * Add templates for `target` without duplicates: a task that already exists for someone else gets
 * `target` added to its "who" (`updateTask`); missing ones are created (`addRoutine` for a routine,
 * `addSuggestion` for a loose idea). Returns how many tasks changed, or null on failure.
 */
export function addTemplatesFor(app: App, opts: { routineId?: string; tpls: TaskTemplate[]; target: Target; withTime: boolean }): number | null {
  const save = app.game.store.get();
  const kids = save.order.filter(id => save.profiles[id]);
  const tasks = Object.values(save.family.tasks);
  let changed = 0, missing = 0;
  for (const tpl of opts.tpls) {
    const t = matchTask(tasks, tpl, opts.withTime);
    if (!t) { missing++; continue; }
    if (reaches(t, opts.target, kids)) continue;
    const merged = opts.target === 'all' ? kids : [...new Set([...(t.assignees as ProfileId[]), opts.target])];
    const assignees: TaskDef['assignees'] = merged.length >= kids.length && kids.every(k => merged.includes(k)) ? 'all' : merged;
    if (app.ok(app.actions.updateTask(t.id, { assignees })) === null) return null;
    changed++;
  }
  if (missing) {
    const who: TaskDef['assignees'] = opts.target === 'all' ? 'all' : [opts.target];
    if (opts.routineId) {
      const n = app.ok(app.actions.addRoutine(opts.routineId, who));
      if (n === null) return null;
      changed += n;
    } else {
      for (const tpl of opts.tpls) {
        if (matchTask(tasks, tpl, opts.withTime)) continue;
        if (app.ok(app.actions.addSuggestion(tpl, who)) === null) return null;
        changed++;
      }
    }
  }
  return changed;
}

/** Tomorrow's day key (for "Solo mañana"). */
export const tomorrow = (today: DayKey): DayKey => addDays(today, 1);

/**
 * The task editor (a kit Sheet): title, who, when, time of day, effort (with its reward shown),
 * icon, category, "needs your OK". Built so a new task takes a title and one tap on Guardar: every
 * other field starts on a sensible default.
 */
import { useEffect, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import type { TaskInput } from '../../../core/family';
import type { DayKey, ProfileId, TaskCategory, TaskDef, TaskSchedule } from '../../../core/types';
import { useApp, useSave } from '../../app/context';
import { Button, ConfirmDialog, Icon, Select, Sheet, TextField, Toggle, cx, uiSound, type IconName } from '../../kit';
import {
  CATEGORIES, Choices, EFFORTS, RewardLine, TASK_ICONS, TIMES, WEEKDAYS, icon, lifeReward, notify, relativeDay, tomorrow, type Tod,
} from './common';

type When = 'daily' | 'weekly' | 'once';
const SCHOOL = [1, 2, 3, 4, 5];

interface Form {
  title: string;
  icon: IconName;
  category: TaskCategory;
  effort: 1 | 2 | 3;
  who: 'all' | ProfileId[];
  when: When;
  weekdays: number[];
  day: DayKey;
  tod: Tod;
  needsApproval: boolean;
}

/** What a new task begins with, when something in the game proposed it (a wish of the twelve grapes). */
export type TaskStart = Partial<Pick<Form, 'title' | 'icon' | 'category' | 'who'>>;

function fromTask(t: TaskDef | null, today: DayKey, approvalDefault: boolean, start?: TaskStart): Form {
  if (!t) {
    return { title: '', icon: 'star', category: 'otro', effort: 1, who: 'all', when: 'daily', weekdays: SCHOOL, day: today, tod: 'any', needsApproval: approvalDefault, ...start };
  }
  const s = t.schedule;
  return {
    title: t.title,
    icon: icon(t.icon),
    category: t.category,
    effort: t.effort,
    who: t.assignees === 'all' ? 'all' : [...t.assignees],
    when: s.kind,
    weekdays: s.kind === 'weekly' ? [...s.weekdays] : SCHOOL,
    day: s.kind === 'once' ? s.day : today,
    tod: t.timeOfDay ?? 'any',
    needsApproval: t.needsApproval,
  };
}

export function TaskEditor({ open, task, start, onClose }: { open: boolean; task: TaskDef | null; start?: TaskStart; onClose: () => void }) {
  const app = useApp();
  const today = useSave((_, env) => env.day);
  const approvalDefault = useSave(save => save.family.options.approvalDefault);
  const kids = useSave(save => save.order.filter(id => save.profiles[id]).map(id => ({ id, name: save.profiles[id].name })));
  const [f, setF] = useState<Form>(() => fromTask(task, today, approvalDefault, start));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [allIcons, setAllIcons] = useState(false);

  // a fresh form every time the sheet opens
  useEffect(() => {
    if (!open) return;
    setF(fromTask(task, today, approvalDefault, start));
    setError('');
    setBusy(false);
    setAllIcons(!!task && !TASK_ICONS.slice(0, 12).includes(icon(task.icon)));
  }, [open, task?.id]);

  const set = (patch: Partial<Form>): void => setF(cur => ({ ...cur, ...patch }));

  const pickWho = (v: string): void => {
    if (v === 'all') { set({ who: 'all' }); return; }
    const cur = f.who === 'all' ? [] : f.who;
    const next = cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v];
    set({ who: next.length === 0 || next.length === kids.length ? 'all' : next });
  };
  const toggleDay = (d: number): void => {
    const next = f.weekdays.includes(d) ? f.weekdays.filter(x => x !== d) : [...f.weekdays, d];
    set({ weekdays: next });
  };

  const save = (): void => {
    const title = f.title.trim();
    if (!title) { setError('Escribe qué hay que hacer'); uiSound('error'); return; }
    if (f.when === 'weekly' && !f.weekdays.length) { uiSound('error'); notify({ text: 'Elige al menos un día', icon: 'calendar', tone: 'honey' }); return; }
    const schedule: TaskSchedule = f.when === 'daily' ? { kind: 'daily' }
      : f.when === 'weekly' ? { kind: 'weekly', weekdays: [...f.weekdays].sort() }
      : { kind: 'once', day: f.day };
    const input: TaskInput = {
      title, icon: f.icon, category: f.category, effort: f.effort, assignees: f.who, schedule,
      timeOfDay: f.tod === 'any' ? undefined : f.tod, needsApproval: f.needsApproval,
    };
    setBusy(true);
    const r = task ? app.ok(app.actions.updateTask(task.id, input)) : app.ok(app.actions.addTask(input));
    setBusy(false);
    if (!r) return;
    uiSound('success');
    notify({ text: task ? 'Tarea guardada' : `¡Lista! «${r.title}»`, icon: 'check', tone: 'leaf' });
    onClose();
  };

  const remove = (): void => {
    if (!task) return;
    setAsking(false);
    if (app.ok(app.actions.deleteTask(task.id)) === null) return;
    notify({ text: 'Tarea borrada', icon: 'trash', tone: 'coral' });
    onClose();
  };

  const whoValue = f.who === 'all' ? ['all'] : f.who;
  const r = lifeReward(f.effort);
  const icons = allIcons ? [...TASK_ICONS] : TASK_ICONS.slice(0, 12);
  if (!icons.includes(f.icon)) icons.push(f.icon);
  const onceOptions = [today, tomorrow(today)];
  if (!onceOptions.includes(f.day)) onceOptions.push(f.day);

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={task ? 'Editar tarea' : 'Nueva tarea'}
        icon={task ? 'edit' : 'plus'}
        iconTone="leaf"
        size="lg"
        class="s-parent-editor"
        footer={
          <div class="s-parent-editor__foot">
            {task && <Button variant="ghost" size="md" icon="trash" onClick={() => setAsking(true)} class="s-parent__danger-ghost">Borrar</Button>}
            <Button variant="primary" size="lg" icon="check" busy={busy} onClick={save} class="s-parent-editor__save">Guardar</Button>
          </div>
        }
      >
        <div class="s-parent-editor__form">
          <div class="s-parent-editor__title-row">
            <span class="s-parent-editor__preview" aria-hidden="true"><Icon name={f.icon} size={44} /></span>
            <TextField
              label="¿Qué hay que hacer?"
              value={f.title}
              placeholder="Ej. Tender la cama"
              maxLength={CONFIG.limits.taskTitleMax}
              error={error || undefined}
              hint={error ? undefined : 'Escríbelo como lo diría tu peque: «Recoger mi cuarto»'}
              autoFocus={!task && !start}
              onInput={v => { set({ title: v }); if (error) setError(''); }}
              onEnter={save}
            />
          </div>

          {kids.length > 1 && (
            <Choices
              label="¿Quién?"
              multi
              value={whoValue}
              onChange={pickWho}
              options={[{ value: 'all', label: 'Todos', icon: 'hug' }, ...kids.map(k => ({ value: k.id, label: k.name }))]}
            />
          )}

          <Choices<When>
            label="¿Cuándo?"
            value={f.when}
            onChange={v => set({ when: v })}
            cols={3}
            options={[
              { value: 'daily', label: 'Diario', icon: 'refresh' },
              { value: 'weekly', label: 'Algunos días', icon: 'calendar' },
              { value: 'once', label: 'Una vez', icon: 'pin' },
            ]}
          />
          {f.when === 'weekly' && (
            <div class="s-parent-editor__days">
              <div class="s-parent-editor__weekdays" role="group" aria-label="Días de la semana">
                {WEEKDAYS.map(w => (
                  <button key={w.day} type="button" role="checkbox" aria-checked={f.weekdays.includes(w.day)} aria-label={w.long}
                    class={cx('s-parent-editor__wd', f.weekdays.includes(w.day) && 'is-on')}
                    onClick={() => { uiSound('toggle'); toggleDay(w.day); }}>
                    {w.short}
                  </button>
                ))}
              </div>
              <div class="s-parent-editor__presets">
                <Button variant="secondary" size="sm" onClick={() => set({ weekdays: SCHOOL })}>Lunes a viernes</Button>
                <Button variant="secondary" size="sm" onClick={() => set({ weekdays: [6, 0] })}>Fin de semana</Button>
              </div>
            </div>
          )}
          {f.when === 'once' && (
            <Choices<DayKey>
              label="¿Qué día?"
              hideLabel
              value={f.day}
              onChange={v => set({ day: v })}
              size="sm"
              options={onceOptions.map(d => ({ value: d, label: relativeDay(d, today), disabled: d < today }))}
            />
          )}

          <Choices<Tod>
            label="¿A qué hora del día?"
            value={f.tod}
            onChange={v => set({ tod: v })}
            cols={2}
            options={TIMES.map(t => ({ value: t.value, label: t.label, icon: t.icon, tone: t.tone }))}
            class="s-parent-editor__tod"
          />

          <div class="s-parent__choices">
            <span class="k-field__label">¿Cuánto esfuerzo?</span>
            <div class="s-parent-editor__efforts" role="radiogroup" aria-label="Esfuerzo">
              {EFFORTS.map(e => {
                const rr = lifeReward(e.value);
                return (
                  <button key={e.value} type="button" role="radio" aria-checked={f.effort === e.value}
                    class={cx('s-parent-editor__effort', f.effort === e.value && 'is-on')}
                    onClick={() => { uiSound('tap'); set({ effort: e.value }); }}>
                    <span class="s-parent-editor__dots" aria-hidden="true">{[1, 2, 3].map(n => <i key={n} class={cx(n <= e.value && 'is-on')} />)}</span>
                    <b>{e.label}</b>
                    <RewardLine pearls={rr.pearls} stars={rr.stars} />
                  </button>
                );
              })}
            </div>
            <span class="k-field__hint">Al terminarla gana {r.pearls} perlas y {r.stars === 1 ? '1 estrella' : `${r.stars} estrellas`}.</span>
          </div>

          <div class="s-parent__choices">
            <span class="k-field__label">Dibujo</span>
            <div class="s-parent-editor__icons" role="radiogroup" aria-label="Dibujo de la tarea">
              {icons.map(ic => (
                <button key={ic} type="button" role="radio" aria-checked={f.icon === ic} aria-label={ic}
                  class={cx('s-parent-editor__icon', f.icon === ic && 'is-on')}
                  onClick={() => { uiSound('tap'); set({ icon: ic }); }}>
                  <Icon name={ic} size={32} />
                </button>
              ))}
              {!allIcons && (
                <button type="button" class="s-parent-editor__icon is-more" onClick={() => { uiSound('tap'); setAllIcons(true); }}>
                  <Icon name="plus" size={24} mono /><span>Más</span>
                </button>
              )}
            </div>
          </div>

          <Select<TaskCategory>
            label="Tipo de tarea"
            value={f.category}
            onChange={v => set({ category: v })}
            options={CATEGORIES.map(c => ({ value: c.value, label: c.label, icon: c.icon }))}
          />

          <Toggle
            icon="check"
            label="Necesita tu OK"
            hint={f.needsApproval ? 'Gana su premio cuando la apruebes' : 'Gana su premio en cuanto toca «¡Ya lo hice!»'}
            checked={f.needsApproval}
            onChange={v => set({ needsApproval: v })}
          />
        </div>
      </Sheet>
      <ConfirmDialog
        open={asking}
        title="¿Borrar esta tarea?"
        message={<>«{task?.title}» deja de salir en «Mi día». Lo que ya hicieron no cambia.</>}
        icon="trash"
        iconTone="coral"
        confirmLabel="Borrar"
        confirmVariant="warn"
        confirmIcon="trash"
        onConfirm={remove}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

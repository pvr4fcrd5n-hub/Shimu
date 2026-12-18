/**
 * Tareas: the family's tasks (`taskList`) grouped by time of day, paused ones last. Tap a task to
 * edit it; pause / resume (`setTaskActive`) and delete (`deleteTask`, confirm) right on the row.
 * "Nueva tarea" opens the editor; "Rutinas e ideas" adds routines and suggestions in one tap.
 * The older players' own goals (Mis metas, `source: 'self'`) are never mixed in: they have their own
 * group at the end, with the player's name, read-only except delete.
 */
import { useRef, useState } from 'preact/hooks';
import { taskList, type TaskRow } from '../../../core/selectors';
import type { TaskDef } from '../../../core/types';
import { useApp, useSave } from '../../app/context';
import { Button, ConfirmDialog, EmptyState, Icon, IconButton, confetti, cx } from '../../kit';
import { TaskEditor } from './TaskEditor';
import { Ideas } from './Ideas';
import { RewardLine, Section, TIMES, icon, lifeReward, scheduleText, type PageIntent, notify } from './common';

export function TasksPage({ intent }: { intent: PageIntent }) {
  const app = useApp();
  const rows = useSave((save, env) => taskList(save, env));
  const today = useSave((_, env) => env.day);
  const kidCount = useSave(save => save.order.length);
  const [editing, setEditing] = useState<{ open: boolean; task: TaskDef | null }>({ open: !!intent.newTask, task: null });
  const [ideas, setIdeas] = useState(!!intent.ideas);
  const [deleting, setDeleting] = useState<TaskDef | null>(null);

  // what the confirm shows while it fades out, after `deleting` was cleared
  const lastDeleting = useRef<TaskDef | null>(null);
  if (deleting) lastDeleting.current = deleting;
  const shown = deleting ?? lastDeleting.current;
  const own = rows.filter(r => r.task.source === 'self');
  const mine = rows.filter(r => r.task.source !== 'self');
  const active = mine.filter(r => r.task.active);
  const paused = mine.filter(r => !r.task.active);

  const togglePause = (t: TaskDef): void => {
    if (app.ok(app.actions.setTaskActive(t.id, !t.active)) === null) return;
    notify(t.active ? { text: `En pausa: «${t.title}»`, icon: 'pause', tone: 'sky' } : { text: `De vuelta: «${t.title}»`, icon: 'play', tone: 'leaf' });
  };
  const remove = (): void => {
    const t = deleting;
    setDeleting(null);
    if (!t || app.ok(app.actions.deleteTask(t.id)) === null) return;
    notify({ text: t.source === 'self' ? 'Meta borrada' : 'Tarea borrada', icon: 'trash', tone: 'coral' });
  };
  const addVacaciones = (): void => {
    const n = app.ok(app.actions.addRoutine('vacaciones'));
    if (n === null) return;
    confetti({ count: 50 });
    notify({ text: n ? `¡Listo! ${n} tareas nuevas` : 'Ya tenías estas tareas', icon: 'check', tone: 'leaf' });
  };

  const deleteDialog = (
    <ConfirmDialog
      open={!!deleting}
      title={shown?.source === 'self' ? '¿Borrar esta meta?' : '¿Borrar esta tarea?'}
      message={shown?.source === 'self'
        ? <>«{shown.title}» de {ownerName(rows, shown.id)} deja de salir en «Mi día». Lo que ya hizo no cambia.</>
        : <>«{shown?.title}» deja de salir en «Mi día». Lo que ya hicieron no cambia.</>}
      icon="trash"
      iconTone="coral"
      confirmLabel="Borrar"
      confirmVariant="warn"
      confirmIcon="trash"
      onConfirm={remove}
      onCancel={() => setDeleting(null)}
    />
  );
  const editor = <TaskEditor open={editing.open} task={editing.task} onClose={() => setEditing(e => ({ ...e, open: false }))} />;
  const ideasSheet = <Ideas open={ideas} onClose={() => setIdeas(false)} />;

  const ownSection = own.length ? (
    <Section key="own" title="Metas propias" icon="flag" tone="lilac" class="s-parent__own"
      extra={<span class="s-parent__pill">{own.length}</span>}>
      <p class="s-parent__muted">Las puso cada jugador en «Mis metas». Tú no las cambias, pero puedes borrarlas.</p>
      <ul class="s-parent__tasks">
        {own.map(r => <OwnGoalItem key={r.task.id} r={r} today={today} onDelete={() => setDeleting(r.task)} />)}
      </ul>
    </Section>
  ) : null;

  // only the players' own goals so far: keep the buttons close and the goals in view
  if (!mine.length && own.length) {
    return (
      <div class="s-parent__stack">
        <div class="s-parent__bar-actions">
          <Button variant="primary" size="md" icon="plus" onClick={() => setEditing({ open: true, task: null })}>Nueva tarea</Button>
          <Button variant="secondary" size="md" icon="sparkle" onClick={() => setIdeas(true)}>Rutinas e ideas</Button>
        </div>
        <p class="s-parent__count">Aún no hay tareas tuyas. Las que pongas salen en «Mi día» de cada jugador.</p>
        {ownSection}
        {editor}{ideasSheet}{deleteDialog}
      </div>
    );
  }

  if (!mine.length) {
    return (
      <div class="s-parent__stack">
        <EmptyState
          icon="quests"
          title="Aún no hay tareas"
          text="Las tareas que pongas aquí salen en «Mi día» de cada jugador. Empieza con una rutina lista."
          action={
            <div class="s-parent__empty-actions">
              <Button variant="good" size="lg" icon="plus" onClick={addVacaciones}>Agregar Vacaciones</Button>
              <Button variant="secondary" size="md" icon="edit" onClick={() => setEditing({ open: true, task: null })}>Escribir una tarea</Button>
              <Button variant="ghost" size="sm" icon="sparkle" onClick={() => setIdeas(true)}>Ver más rutinas e ideas</Button>
            </div>
          }
        />
        {editor}{ideasSheet}{deleteDialog}
      </div>
    );
  }

  const groups = TIMES.map(t => ({ ...t, rows: active.filter(r => (r.task.timeOfDay ?? 'any') === t.value) })).filter(g => g.rows.length);

  return (
    <div class="s-parent__stack">
      <div class="s-parent__bar-actions">
        <Button variant="primary" size="md" icon="plus" onClick={() => setEditing({ open: true, task: null })}>Nueva tarea</Button>
        <Button variant="secondary" size="md" icon="sparkle" onClick={() => setIdeas(true)}>Rutinas e ideas</Button>
      </div>
      <p class="s-parent__count">
        {active.length === 1 ? '1 tarea activa' : `${active.length} tareas activas`}
        {paused.length ? ` · ${paused.length} en pausa` : ''}
        {' · Toca una para cambiarla'}
      </p>

      {groups.map(g => (
        <Section key={g.value} title={g.value === 'any' ? 'A cualquier hora' : `En la ${g.label.toLowerCase()}`} icon={g.icon} tone={g.tone}>
          <ul class="s-parent__tasks">
            {g.rows.map(r => <TaskItem key={r.task.id} r={r} today={today} showWho={kidCount > 1}
              onEdit={() => setEditing({ open: true, task: r.task })} onPause={() => togglePause(r.task)} onDelete={() => setDeleting(r.task)} />)}
          </ul>
        </Section>
      ))}

      {paused.length > 0 && (
        <Section title="En pausa" icon="pause" tone="paper">
          <p class="s-parent__muted">No salen en «Mi día» hasta que las actives otra vez.</p>
          <ul class="s-parent__tasks">
            {paused.map(r => <TaskItem key={r.task.id} r={r} today={today} showWho={kidCount > 1}
              onEdit={() => setEditing({ open: true, task: r.task })} onPause={() => togglePause(r.task)} onDelete={() => setDeleting(r.task)} />)}
          </ul>
        </Section>
      )}

      {editor}{ideasSheet}
      {ownSection}
      {deleteDialog}
    </div>
  );
}

function TaskItem({ r, today, showWho, onEdit, onPause, onDelete }: {
  r: TaskRow; today: string; showWho: boolean; onEdit: () => void; onPause: () => void; onDelete: () => void;
}) {
  const t = r.task;
  const rw = lifeReward(t.effort);
  const tone = TIMES.find(x => x.value === (t.timeOfDay ?? 'any'))?.tone ?? 'sky';
  return (
    <li class={cx('s-parent__task', !t.active && 'is-paused')}>
      <button type="button" class="s-parent__task-main" onClick={onEdit} aria-label={`Editar ${t.title}`}>
        <span class={cx('s-parent__task-medal', `tone-${t.active ? tone : 'paper'}`)} aria-hidden="true"><Icon name={icon(t.icon)} size={34} /></span>
        <span class="s-parent__task-text">
          <span class="s-parent__task-title">{t.title}</span>
          <span class="s-parent__task-meta">
            {showWho && t.assignees !== 'all' && <span class="s-parent__tag tone-lilac"><Icon name="hug" size={18} />{r.who.join(', ')}</span>}
            {t.schedule.kind !== 'daily' && <span class="s-parent__tag tone-sky"><Icon name="calendar" size={18} />{scheduleText(t.schedule, today)}</span>}
            {t.needsApproval && <span class="s-parent__tag tone-honey"><Icon name="check" size={18} />Con tu OK</span>}
            <RewardLine pearls={rw.pearls} stars={rw.stars} />
          </span>
        </span>
      </button>
      <div class="s-parent__task-actions">
        <IconButton icon={t.active ? 'pause' : 'play'} label={t.active ? `Pausar ${t.title}` : `Activar ${t.title}`} size="sm" tone={t.active ? undefined : 'leaf'} onClick={onPause} />
        <IconButton icon="trash" label={`Borrar ${t.title}`} size="sm" onClick={onDelete} />
      </div>
    </li>
  );
}

const ownerName = (rows: TaskRow[], id: string): string => rows.find(r => r.task.id === id)?.who.join(', ') || 'su dueño';

/** A player's own goal: who set it, what it is, read-only; the only button is delete. */
function OwnGoalItem({ r, today, onDelete }: { r: TaskRow; today: string; onDelete: () => void }) {
  const t = r.task;
  const rw = lifeReward(t.effort);
  return (
    <li class="s-parent__task is-own">
      <div class="s-parent__task-main is-static">
        <span class="s-parent__task-medal tone-lilac" aria-hidden="true"><Icon name={icon(t.icon)} size={34} /></span>
        <span class="s-parent__task-text">
          <span class="s-parent__task-title">{t.title}</span>
          <span class="s-parent__task-meta">
            <span class="s-parent__tag tone-lilac"><Icon name="hug" size={18} />{r.who.join(', ')}</span>
            <span class="s-parent__tag tone-sky"><Icon name="calendar" size={18} />{scheduleText(t.schedule, today)}</span>
            {t.needsApproval && <span class="s-parent__tag tone-honey"><Icon name="check" size={18} />Con tu OK</span>}
            <RewardLine pearls={rw.pearls} stars={rw.stars} />
          </span>
        </span>
      </div>
      <div class="s-parent__task-actions">
        <IconButton icon="trash" label={`Borrar la meta ${t.title} de ${r.who.join(', ')}`} size="sm" onClick={onDelete} />
      </div>
    </li>
  );
}

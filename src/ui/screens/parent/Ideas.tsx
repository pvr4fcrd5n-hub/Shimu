/**
 * "Rutinas e ideas": starter routines (`addRoutine`) and single suggestions by category
 * (`addSuggestion`), each in one tap, for everyone or one child. Things already on the list are
 * marked so nothing is added twice by accident.
 */
import { useState } from 'preact/hooks';
import type { TaskDef } from '../../../core/types';
import type { TaskTemplate } from '../../../data/schema';
import { useApp, useSave } from '../../app/context';
import { Button, Icon, Segmented, Sheet, confetti, cx, toast, uiSound } from '../../kit';
import { CATEGORIES, Choices, icon, lifeReward, scheduleText } from './common';

const norm = (s: string): string => s.trim().toLowerCase();
const has = (tasks: TaskDef[], tpl: TaskTemplate, withTime: boolean): boolean =>
  tasks.some(t => norm(t.title) === norm(tpl.title) && (!withTime || (t.timeOfDay ?? null) === (tpl.timeOfDay ?? null)));

export function Ideas({ open, onClose, start = 'routines' }: { open: boolean; onClose: () => void; start?: 'routines' | 'ideas' }) {
  const app = useApp();
  const data = app.game.data;
  const today = useSave((_, env) => env.day);
  const tasks = useSave(save => Object.values(save.family.tasks));
  const kids = useSave(save => save.order.filter(id => save.profiles[id]).map(id => ({ id, name: save.profiles[id].name })));
  const [tab, setTab] = useState<'routines' | 'ideas'>(start);
  const [who, setWho] = useState<string>('all');
  const assignees: TaskDef['assignees'] = who === 'all' ? 'all' : [who];

  const addRoutine = (id: string, name: string): void => {
    const n = app.ok(app.actions.addRoutine(id, assignees));
    if (n === null) return;
    if (n > 0) confetti({ count: 40 });
    toast({ text: n ? `${name}: ${n === 1 ? '1 tarea nueva' : `${n} tareas nuevas`}` : 'Ya tenías todas estas tareas', icon: n ? 'check' : 'info', tone: n ? 'leaf' : 'sky' });
  };
  const addOne = (tpl: TaskTemplate): void => {
    const t = app.ok(app.actions.addSuggestion(tpl, assignees));
    if (!t) return;
    uiSound('success');
    toast({ text: `Agregada: «${t.title}»`, icon: 'check', tone: 'leaf' });
  };

  return (
    <Sheet open={open} onClose={onClose} title="Rutinas e ideas" icon="sparkle" iconTone="honey" size="lg" class="s-parent-ideas">
      <div class="s-parent-ideas__top">
        <Segmented
          label="Qué ver"
          block
          value={tab}
          onChange={setTab}
          options={[{ value: 'routines', label: 'Rutinas', icon: 'calendar' }, { value: 'ideas', label: 'Ideas sueltas', icon: 'sparkle' }]}
        />
        {kids.length > 1 && (
          <Choices
            label="Para"
            value={who}
            onChange={setWho}
            size="sm"
            options={[{ value: 'all', label: 'Todos', icon: 'hug' }, ...kids.map(k => ({ value: k.id, label: k.name }))]}
          />
        )}
      </div>

      {tab === 'routines' && (
        <ul class="s-parent-ideas__routines">
          {data.routines.map(r => {
            const missing = r.tasks.filter(t => !has(tasks, t, true)).length;
            return (
              <li key={r.id} class="s-parent-ideas__routine">
                <div class="s-parent-ideas__rhead">
                  <b>{r.name}</b>
                  <span>{new Set(r.tasks.map(t => scheduleText(t.schedule, today))).size === 1 ? scheduleText(r.tasks[0].schedule, today) : 'Varios días'} · {r.tasks.length} tareas</span>
                </div>
                <p class="s-parent-ideas__desc">{r.desc}</p>
                <ul class="s-parent-ideas__picons" aria-label="Tareas">
                  {r.tasks.map((t, i) => (
                    <li key={i} class={cx(has(tasks, t, true) && 'is-have')}>
                      <Icon name={icon(t.icon)} size={26} /><span>{t.title}</span>
                    </li>
                  ))}
                </ul>
                <div class="s-parent-ideas__ractions">
                  {missing === 0
                    ? <span class="s-parent-ideas__have"><Icon name="check" size={22} />Ya las tienes</span>
                    : <Button variant="good" size="md" icon="plus" onClick={() => addRoutine(r.id, r.name)}>
                        {missing === r.tasks.length ? 'Agregar' : `Agregar ${missing} que faltan`}
                      </Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {tab === 'ideas' && (
        <div class="s-parent-ideas__cats">
          {CATEGORIES.map(c => {
            const list = data.taskSuggestions.filter(t => (t.category ?? 'otro') === c.value);
            if (!list.length) return null;
            return (
              <section key={c.value} class="s-parent-ideas__cat">
                <h4><Icon name={c.icon} size={26} />{c.label}</h4>
                <div class="s-parent-ideas__chips">
                  {list.map(t => {
                    const got = has(tasks, t, false);
                    const rw = lifeReward(t.effort ?? 1);
                    return (
                      <button key={t.title} type="button" class={cx('s-parent-ideas__chip', got && 'is-have')} disabled={got}
                        onClick={() => addOne(t)} aria-label={got ? `${t.title}: ya está` : `Agregar ${t.title}`}>
                        <Icon name={icon(t.icon)} size={30} />
                        <span class="s-parent-ideas__chip-text">{t.title}</span>
                        <span class="s-parent-ideas__chip-end">
                          {got ? <Icon name="check" size={22} /> : <><Icon name="star" size={18} />{rw.stars}</>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}

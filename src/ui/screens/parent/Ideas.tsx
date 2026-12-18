/**
 * "Rutinas e ideas": starter routines (`addRoutine`) and single suggestions by category
 * (`addSuggestion`), each in one tap, for everyone or one child. Things already on the list are
 * marked so nothing is added twice by accident.
 */
import { useState } from 'preact/hooks';
import { profileList } from '../../../core/selectors';
import type { TaskTemplate } from '../../../data/schema';
import { useApp, useSave } from '../../app/context';
import { Button, Icon, Segmented, Sheet, confetti, cx, uiSound } from '../../kit';
import { CATEGORIES, Choices, addTemplatesFor, hasFor, icon, scheduleText, type Target, notify } from './common';

export function Ideas({ open, onClose, start = 'routines' }: { open: boolean; onClose: () => void; start?: 'routines' | 'ideas' }) {
  const app = useApp();
  const data = app.game.data;
  const today = useSave((_, env) => env.day);
  const tasks = useSave(save => Object.values(save.family.tasks));
  const cards = useSave(save => profileList(save));
  const kids = cards.map(k => ({ id: k.id, name: k.name, stage: k.stage }));
  /** The routine "Hermana o hermano mayor" fits the players in play style 'grande'. */
  const grandes = kids.filter(k => k.stage === 'grande');
  const [tab, setTab] = useState<'routines' | 'ideas'>(start);
  const [who, setWho] = useState<Target>('all');
  const target: Target = who === 'all' || kids.some(k => k.id === who) ? who : 'all';
  const kidIds = kids.map(k => k.id);
  const forName = target === 'all' ? '' : ` para ${kids.find(k => k.id === target)?.name ?? ''}`;
  const has = (t: TaskTemplate, withTime: boolean): boolean => hasFor(tasks, t, withTime, target, kidIds);

  const addRoutine = (id: string, name: string, tpls: TaskTemplate[], targets: Target[] = [target]): void => {
    let n = 0;
    for (const t of targets) {
      const got = addTemplatesFor(app, { routineId: id, tpls, target: t, withTime: true });
      if (got === null) return;
      n += got;
    }
    const names = targets[0] === 'all' ? '' : ` para ${targets.map(t => kids.find(k => k.id === t)?.name ?? '').join(' y ')}`;
    if (n > 0) confetti({ count: 40 });
    notify({ text: n ? `${name}${names}: ${n === 1 ? '1 tarea' : `${n} tareas`}` : 'Ya tenías todas estas tareas', icon: n ? 'check' : 'info', tone: n ? 'leaf' : 'sky' });
  };
  const addOne = (tpl: TaskTemplate): void => {
    const n = addTemplatesFor(app, { tpls: [tpl], target, withTime: false });
    if (!n) return;
    uiSound('success');
    notify({ text: `Agregada${forName}: «${tpl.title}»`, icon: 'check', tone: 'leaf' });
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
            label="¿Para quién?"
            value={who}
            onChange={setWho}
            size="sm"
            options={[{ value: 'all', label: 'Todos', icon: 'hug' }, ...kids.map(k => ({ value: k.id, label: k.name }))]}
          />
        )}
      </div>

      {tab === 'routines' && (
        <ul class="s-parent-ideas__routines">
          {[...data.routines].sort((a, b) => Number(b.id === 'mayor' && grandes.length > 0) - Number(a.id === 'mayor' && grandes.length > 0)).map(r => {
            const missing = r.tasks.filter(t => !has(t, true)).length;
            // suggested for the 'grande' players, and the adult has not picked a player yet
            const sug = r.id === 'mayor' ? grandes : [];
            const sugNames = sug.map(k => k.name).join(' y ');
            const missingSug = sug.length ? r.tasks.filter(t => !sug.every(k => hasFor(tasks, t, true, k.id, kidIds))).length : 0;
            const forSug = target === 'all' && missingSug > 0;
            return (
              <li key={r.id} class={cx('s-parent-ideas__routine', sug.length > 0 && 'is-suggested')}>
                {sug.length > 0 && <span class="s-parent-ideas__suggest"><Icon name="sparkle" size={20} />Ideal para {sugNames} (modo Grande)</span>}
                <div class="s-parent-ideas__rhead">
                  <b>{r.name}</b>
                  <span>{new Set(r.tasks.map(t => scheduleText(t.schedule, today))).size === 1 ? scheduleText(r.tasks[0].schedule, today) : 'Varios días'} · {r.tasks.length} tareas</span>
                </div>
                <p class="s-parent-ideas__desc">{r.desc}</p>
                <ul class="s-parent-ideas__picons" aria-label="Tareas">
                  {r.tasks.map((t, i) => (
                    <li key={i} class={cx(has(t, true) && 'is-have')}>
                      <Icon name={icon(t.icon)} size={26} /><span>{t.title}</span>
                    </li>
                  ))}
                </ul>
                <div class="s-parent-ideas__ractions">
                  {forSug ? (
                    <>
                      <Button variant="good" size="md" icon="plus" onClick={() => addRoutine(r.id, r.name, r.tasks, sug.map(k => k.id))}>Agregar para {sugNames}</Button>
                      {kids.length > sug.length && <Button variant="ghost" size="md" onClick={() => addRoutine(r.id, r.name, r.tasks, ['all'])}>Para todos</Button>}
                    </>
                  ) : sug.length > 0 && target === 'all' && missingSug === 0
                    ? (
                      <>
                        <span class="s-parent-ideas__have"><Icon name="check" size={22} />Ya las tiene {sugNames}</span>
                        {missing > 0 && kids.length > sug.length && <Button variant="ghost" size="md" onClick={() => addRoutine(r.id, r.name, r.tasks, ['all'])}>Agregar para todos</Button>}
                      </>
                    )
                  : missing === 0
                    ? <span class="s-parent-ideas__have"><Icon name="check" size={22} />Ya las tienes</span>
                    : <Button variant="good" size="md" icon="plus" onClick={() => addRoutine(r.id, r.name, r.tasks)}>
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
                    const got = has(t, false);
                    return (
                      <button key={t.title} type="button" class={cx('s-parent-ideas__chip', got && 'is-have')} disabled={got}
                        onClick={() => addOne(t)} aria-label={got ? `${t.title}: ya está` : `Agregar ${t.title}`}>
                        <Icon name={icon(t.icon)} size={30} />
                        <span class="s-parent-ideas__chip-text">{t.title}</span>
                        <span class="s-parent-ideas__chip-end">
                          {got ? <Icon name="check" size={22} /> : <span class="s-parent-ideas__plus"><Icon name="plus" size={20} mono /></span>}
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

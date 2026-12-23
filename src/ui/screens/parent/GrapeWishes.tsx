/**
 * Jugadores: "Sus deseos para 2027", what a player asked for with the twelve grapes, for as long as that year lasts. Each
 * one can become a task: the editor opens already filled in, and nothing is made until the parent saves it.
 */
import { useState } from 'preact/hooks';
import { grapes } from '../../../core/selectors';
import type { ProfileId } from '../../../core/types';
import type { GrapeWish } from '../../../data/schema';
import { useSave } from '../../app/context';
import { Button, Icon, cx } from '../../kit';
import { TaskEditor } from './TaskEditor';
import { icon } from './common';

export function GrapeWishes({ pid, name }: { pid: ProfileId; name: string }) {
  const info = useSave((save, env) => grapes(save, env, pid), [pid]);
  const alone = useSave(save => save.order.filter(id => save.profiles[id]).length < 2);
  /** The titles of the tasks this player has now. */
  const has = useSave(save => Object.values(save.family.tasks).filter(t => t.active && (t.assignees === 'all' || t.assignees.includes(pid))).map(t => t.title), [pid]);
  const [open, setOpen] = useState(false), [wish, setWish] = useState<GrapeWish | null>(null);
  if (!info?.wishes.length) return null;
  return (
    <div class="s-parent__uvas">
      <h4><Icon name="grapes" size={26} />Sus deseos para {info.year}</h4>
      <ul>
        {info.wishes.map(w => {
          const made = has.includes(w.task.title);
          return (
            <li key={w.id} class={cx(made && 'is-made')}>
              <Icon name={icon(w.icon)} size={34} />
              <span>{w.text}</span>
              {made ? <em><Icon name="check" size={20} />Ya es tarea</em>
                : <Button variant="secondary" size="sm" aria-label={`Hacer tarea: ${w.text}, para ${name}`} onClick={() => { setWish(w); setOpen(true); }}>Hacer tarea</Button>}
            </li>
          );
        })}
      </ul>
      <TaskEditor key={wish?.id} open={open} task={null} onClose={() => setOpen(false)}
        start={wish ? { title: wish.task.title, icon: icon(wish.icon), category: wish.task.category, who: alone ? 'all' : [pid] } : undefined} />
    </div>
  );
}

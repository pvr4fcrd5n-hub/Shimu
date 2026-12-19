/**
 * Aprobar: quests waiting for the parents (`approvals`, oldest first) grouped by child. Approve
 * pays at once (`approveQuest(pid, id, true)`); "Aún no" (`false`) sends it back to do properly
 * today, or simply closes it if it is from an earlier day. "Aprobar todo" (`approveAll`).
 */
import { useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { approvals } from '../../../core/selectors';
import type { ApprovalItem } from '../../../core/family';
import { diffDays } from '../../../core/util/time';
import { useApp, useSave } from '../../app/context';
import { Button, EmptyState, Icon, confetti, cx } from '../../kit';
import { ChildAvatar, Note, RewardLine, icon, relativeDay, notify } from './common';
import { DELIVER_LATER, playsElsewhere, reachesLater } from '../../cloud/elsewhere';

export function ApprovalsPage() {
  const app = useApp();
  const list = useSave(save => approvals(save));
  const today = useSave((_, env) => env.day);
  const [leaving, setLeaving] = useState<Record<string, 'yes' | 'no'>>({});
  // children who play on another device (family cloud): the answer travels to their device
  const away = useSave(save => save.order.filter(id => playsElsewhere(save, id)).join(','));
  const isAway = (pid: string): boolean => away.split(',').includes(pid);

  const decide = (a: ApprovalItem, yes: boolean): void => {
    const key = `${a.profileId}/${a.quest.id}`;
    setLeaving(l => ({ ...l, [key]: yes ? 'yes' : 'no' }));
    setTimeout(() => {
      const r = app.ok(app.actions.approveQuest(a.profileId, a.quest.id, yes));
      setLeaving(l => { const n = { ...l }; delete n[key]; return n; });
      if (r === null) return;
      const later = isAway(a.profileId) ? ` ${reachesLater(a.profileName)}` : '';
      if (yes) notify({ text: later ? `¡Aprobada!${later}` : `¡Aprobada! ${a.profileName} ya recibió su premio.`, icon: 'check', tone: 'leaf' });
      else notify({ text: (a.quest.day === today ? `${a.profileName} puede intentarla otra vez hoy.` : 'Listo, esa no cuenta.') + later, icon: 'refresh', tone: 'sky' });
    }, 260);
  };

  const all = (): void => {
    const n = app.ok(app.actions.approveAll());
    if (n === null) return;
    confetti({ count: 70 });
    const later = list.some(a => isAway(a.profileId)) ? ' A quien juega en otro dispositivo le llega cuando se conecte.' : '';
    notify({ text: (n === 1 ? '¡Aprobada!' : `¡${n} aprobadas!`) + later, icon: 'check', tone: 'leaf' });
  };

  if (!list.length) {
    return (
      <EmptyState
        icon="check"
        title="Todo al día"
        text={`Cuando una tarea necesite tu OK, aparecerá aquí. Si no la apruebas, se aprueba sola en ${CONFIG.approvalAutoDays} días. Las metas propias esperan hasta que contestes.`}
      />
    );
  }

  const byKid = new Map<string, ApprovalItem[]>();
  for (const a of list) byKid.set(a.profileId, [...(byKid.get(a.profileId) ?? []), a]);

  return (
    <div class="s-parent__stack">
      <div class="s-parent__approve-top">
        <p><b>{list.length === 1 ? '1 tarea espera tu OK' : `${list.length} tareas esperan tu OK`}</b></p>
        <Button variant="good" size="md" icon="check" onClick={all} disabled={Object.keys(leaving).length > 0}>Aprobar todo</Button>
      </div>
      <Note icon="info" tone="sky">
        «Aún no» no quita nada: si es de hoy, la puede volver a hacer bien. Las tareas que esperan más de {CONFIG.approvalAutoDays} días se aprueban solas. Las <b>metas propias</b> no: esperan hasta que tú contestes.
      </Note>

      {[...byKid.entries()].map(([pid, items]) => (
        <section key={pid} class="s-parent__approve-kid">
          <header class="s-parent__approve-head">
            <ChildAvatar pid={pid} size={52} />
            <h3>{items[0].profileName}</h3>
            <span class="s-parent__pill">{items.length}</span>
          </header>
          {isAway(pid) && <p class="s-parent__away"><Icon name="cloud" size={20} />Juega en otro dispositivo. {DELIVER_LATER}</p>}
          <ul class="s-parent__approvals">
            {items.map(a => {
              const q = a.quest;
              const key = `${a.profileId}/${q.id}`;
              const old = diffDays(q.day, today);
              const own = q.kind === 'life' && !!q.self;
              return (
                <li key={key} class={cx('s-parent__approval', own && 'is-own', leaving[key] && `is-leaving is-${leaving[key]}`)}>
                  <span class={cx('s-parent__task-medal', own ? 'tone-lilac' : 'tone-honey')} aria-hidden="true"><Icon name={icon(q.icon)} size={34} /></span>
                  <div class="s-parent__approval-text">
                    <b>{q.title}</b>
                    <span class="s-parent__task-meta">
                      {own && <span class="s-parent__tag tone-lilac"><Icon name="flag" size={18} />Meta propia</span>}
                      <span class={cx('s-parent__tag', old >= 1 && 'tone-peach')}><Icon name="clock" size={18} />{relativeDay(q.day, today)}</span>
                      <RewardLine pearls={q.reward.pearls} stars={q.reward.stars} />
                    </span>
                  </div>
                  <div class="s-parent__approval-actions">
                    <Button variant="secondary" size="sm" onClick={() => decide(a, false)} disabled={!!leaving[key]}>Aún no</Button>
                    <Button variant="good" size="sm" icon="check" onClick={() => decide(a, true)} disabled={!!leaving[key]}>Aprobar</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

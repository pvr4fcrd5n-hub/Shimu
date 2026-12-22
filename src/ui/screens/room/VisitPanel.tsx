/**
 * "Su avance" on a visit: the sibling's portrait, name, Nivel, Estrellas, Racha, a ¡Día completo!
 * badge, a friendly grid of what they have found and made, and the big "Mandar un Cariñito" button
 * (one per sibling per day; the child picks the message with one tap). Not live: their last save.
 * Phones: a bottom sheet that folds down to a small tab; tablets: a card on the right.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { carinito, profileList, visitCard } from '../../../core/selectors';
import type { ProfileId } from '../../../core/types';
import { useApp, useProfileId, useSave, useThumb } from '../../app/context';
import { Button, Icon, Sheet, cx, formatNumber, toast, uiSound, type IconName } from '../../kit';
import { GiftStrip } from '../gift/door';
import { updatedText } from '../../cloud/model';
import { useNow } from '../../cloud/useCloud';

interface Stat { icon: IconName; value: string; label: string; tone: string; wide?: boolean }

export function VisitPanel({ ownerId, folded, onFold }: { ownerId: ProfileId; folded: boolean; onFold: (folded: boolean) => void }) {
  const app = useApp();
  const pid = useProfileId();
  const v = useSave((s, env) => visitCard(s, env, ownerId), [ownerId]);
  const sent = useSave((s, env) => (pid ? carinito(s, env, pid).all.find(c => c.id === ownerId)?.sentToday ?? false : false), [pid, ownerId]);
  const messages = useSave((s, env) => (pid ? carinito(s, env, pid).messages : []), [pid]);
  // a sibling who plays on another device (family cloud): when their device last saved
  const seenAt = useSave(s => { const c = profileList(s).find(p => p.id === ownerId); return c && !c.here ? c.seenAt : null; }, [ownerId]);
  const now = useNow();
  useEffect(() => { app.cloud.soon(); }, [app, ownerId]);
  const face = useThumb(v ? { kind: 'avatar', avatar: v.avatar, outfit: v.outfit, pose: 'bust', size: 128 } : null);
  const [picking, setPicking] = useState(false);
  // a double tap on a message must send one Cariñito, not a second one that the rules refuse
  const sending = useRef(false);
  if (!v) return null;

  const st = v.stats;
  const stats: Stat[] = [
    { icon: 'shell', value: `${formatNumber(st.finds)}/${formatNumber(st.findsTotal)}`, label: 'Álbum', tone: 'sky' },
    { icon: 'trophy', value: `${formatNumber(st.collections)}/${formatNumber(st.collectionsTotal)}`, label: 'Colecciones', tone: 'honey' },
    { icon: 'heart', value: formatNumber(st.friendHearts), label: 'Corazones', tone: 'berry' },
    { icon: 'balloon', value: formatNumber(st.islands), label: st.islands === 1 ? 'Isla' : 'Islas', tone: 'leaf' },
    { icon: 'shirt', value: formatNumber(st.outfitPieces), label: 'Ropa', tone: 'lilac' },
    { icon: 'sofa', value: formatNumber(st.furniturePieces), label: 'Muebles', tone: 'peach' },
    { icon: 'calendar', value: formatNumber(st.daysComplete), label: st.daysComplete === 1 ? 'Día completo' : 'Días completos', tone: 'coral', wide: true },
  ];

  const send = (i: number): void => {
    if (sending.current) return;
    sending.current = true;
    setTimeout(() => { sending.current = false; }, 1200);
    const r = app.ok(app.actions.sendCarinito(ownerId, i));
    setPicking(false);
    if (!r) return;
    app.audio.sfx('heart');
    app.world.celebrate('hearts');
    toast({ text: `¡Cariñito enviado a ${v.name}!`, icon: 'heart', tone: 'berry', id: 'room-carinito' });
  };

  return (
    <section class={cx('s-room__visit', folded && 'is-folded')} aria-label={`Su avance: ${v.name}`} data-inset="dock">
      <button type="button" class="s-room__visit-head" onClick={() => { uiSound('tap'); onFold(!folded); }}
        aria-expanded={!folded} aria-label={folded ? `Ver el avance de ${v.name}` : `Esconder el avance de ${v.name}`}>
        <span class="s-room__face" aria-hidden="true">{face ? <img src={face} alt="" draggable={false} /> : <span class="s-room__wait" />}</span>
        <span class="s-room__who">
          <span class="s-room__kicker">Su avance</span>
          <span class={cx('s-room__name', v.name.length > 8 && 'is-long', v.name.length > 10 && 'is-longer')}>{v.name}</span>
        </span>
        <span class="s-room__lvl" aria-label={`Nivel ${v.level}`}><small>Nivel</small>{v.level}</span>
        <span class="s-room__fold" aria-hidden="true"><Icon name={folded ? 'up' : 'down'} size={24} mono /></span>
      </button>

      {!folded && (
        <div class="s-room__visit-body">
          {seenAt !== null && <p class="s-room__ago"><Icon name="cloud" size={20} />{updatedText(now, seenAt)}</p>}
          <div class="s-room__chips">
            <span class="s-room__chip tone-honey"><Icon name="star" size={24} />{formatNumber(v.stars)}<span class="s-room__chip-l">Estrellas</span></span>
            <span class="s-room__chip tone-coral" aria-label={`Racha: ${v.streak} ${v.streak === 1 ? 'día seguido' : 'días seguidos'}`}><Icon name="streak" size={24} />{formatNumber(v.streak)}<span class="s-room__chip-l">Racha</span></span>
            {v.today.complete && <span class="s-room__chip s-room__chip--done tone-leaf"><Icon name="check" size={22} mono />¡Día completo!</span>}
          </div>
          <ul class="s-room__stats">
            {stats.map((s, i) => (
              <li key={s.icon} class={cx('s-room__stat', `tone-${s.tone}`, s.wide && 's-room__stat--wide')} style={{ animationDelay: `${i * 40}ms` }}>
                <span class="s-room__stat-icon" aria-hidden="true"><Icon name={s.icon} size={26} /></span>
                <span class="s-room__stat-v">{s.value}</span>
                <span class="s-room__stat-l">{s.label}</span>
              </li>
            ))}
          </ul>
          <div class="gf-beside">
            {sent ? (
              <p class="s-room__sent" role="status"><Icon name="heart" size={26} />¡Cariñito enviado!</p>
            ) : (
              <Button icon="heart" tone="berry" size="lg" block class="s-room__send" onClick={() => setPicking(true)}>Mandar un Cariñito</Button>
            )}
            <GiftStrip to={ownerId} />
          </div>
        </div>
      )}

      <Sheet open={picking} onClose={() => setPicking(false)} title={`Un Cariñito para ${v.name}`} icon="heart" iconTone="berry" size="sm">
        <p class="s-room__pick-lead">Escoge uno. Le llegan unas perlitas a su Buzón.</p>
        <div class="s-room__msgs">
          {messages.map((m, i) => (
            <button key={i} type="button" class="s-room__msg" onClick={() => send(i)}>
              <span class="s-room__msg-t">{m.title}</span>
              <span class="s-room__msg-b">{m.body}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </section>
  );
}

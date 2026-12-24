/** A card that opens the Pasaporte de inglés from another screen (Amigos, Álbum): the little book, its stamps and what comes next. */
import { chats as chatsOf } from '../../../core/selectors';
import { useApp, useProfileId, useSave } from '../../app/context';
import { Icon, cx, uiSound } from '../../kit';
import './door.css';

export function PassportDoor({ class: k }: { class?: string }) {
  const app = useApp(), pid = useProfileId(), info = useSave((s, env) => (pid ? chatsOf(s, env, pid) : null), [pid]);
  if (!info?.list.length) return null;
  const total = info.list.length, prize = info.next ? app.game.data.items[info.next.item]?.name : undefined, waiting = info.today.filter(c => !c.done).length;
  const line = info.stamps >= total ? '¡Lleno! Ya platicas con todos.' : info.stamps === 0 ? 'Platica en inglés y junta sellos.' : prize && info.next ? `${info.next.left === 1 ? 'Un sello más' : `${info.next.left} sellos más`}: ${prize}` : 'Platica en inglés y junta más sellos.';
  return (
    <button type="button" class={cx('s-passdoor', k)} onClick={() => { uiSound('tap'); app.ui.open('passport', {}); }}>
      <span class="s-passdoor__book" aria-hidden="true">
        <svg viewBox="0 0 60 78">
          <rect x="3" y="3" width="55" height="73" rx="8" fill="#FFFAEF" /><rect x="1" y="1" width="55" height="73" rx="8" fill="#7B67CF" /><path d="M9 1V74" stroke="#5B48AE" stroke-width="2.4" />
          <rect x="13" y="6" width="38" height="63" rx="5" fill="none" stroke="#FFE39A" stroke-width="1.4" stroke-dasharray="3 3" />
          <g fill="none" stroke="#FFE39A" stroke-width="2" stroke-linecap="round"><circle cx="32" cy="32" r="12" /><ellipse cx="32" cy="32" rx="5" ry="12" /><path d="M20 32H44M22 25.500C28 28 36 28 42 25.500M22 38.500C28 36 36 36 42 38.500" /></g>
          <path d="M22 54H42M25 60H39" stroke="#FFE39A" stroke-width="2.6" stroke-linecap="round" />
        </svg>
      </span>
      <span class="s-passdoor__say"><b><span lang="en">English Passport</span></b><small>{line}</small></span>
      <span class="s-passdoor__n" aria-label={`${info.stamps} de ${total} sellos`}><b>{info.stamps}</b><small>de {total}</small></span>
      {waiting > 0 && <em class="s-passdoor__hi" lang="en">Hi!</em>}
      <Icon name="next" size={24} mono />
    </button>
  );
}

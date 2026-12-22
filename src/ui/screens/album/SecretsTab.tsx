/**
 * Álbum → Secretos: a small violet notebook. It exists only from the first secret (or duck) on.
 *   Secretos   the ones found as round stamps (tap = its line aloud), the riddles of the next three, the rest "???"
 *   Patitos    twelve places round a pond: the ones found, and the clue of the others
 */
import { useState } from 'preact/hooks';
import { secretBook } from '../../../core/selectors';
import type { DuckPage, SecretPage } from '../../../core/secrets';
import { useApp, useProfileId, useSave, useThumb } from '../../app/context';
import { Icon, cx, uiSound } from '../../kit';
import './secrets.css';

const QUACK = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];

function Stamp({ s, i }: { s: SecretPage; i: number }) {
  const app = useApp();
  const src = useThumb({ kind: 'model', model: `sec_pic_${s.id}`, size: 192 });
  const [hop, setHop] = useState(0);
  return (
    <button type="button" class="nb__stamp" style={{ '--tilt': `${[-5, 3, -2, 5, -4][i % 5]}deg` } as Record<string, string>} onClick={() => { setHop(h => h + 1); uiSound('tap'); app.say(`${s.title}. ${s.line}`, 'es'); }}>
      <span class={cx('nb__pic', hop > 0 && 'is-hop')} key={hop}>{src && <img src={src} alt="" draggable={false} />}</span>
      <span class="nb__title">{s.title}</span>
      <span class="nb__line">{s.line}</span>
    </button>
  );
}

function Duck({ d, i }: { d: DuckPage; i: number }) {
  const app = useApp();
  const src = useThumb({ kind: 'model', model: d.found ? `duck_${d.id}` : 'duck_plain', size: 176 });
  const [hop, setHop] = useState(0);
  const tap = (): void => {
    if (d.found) { setHop(h => h + 1); app.audio.sfx('quack', { pitch: 2 ** (QUACK[i]! / 12) }); return; }
    uiSound('tap');
    if (d.riddle) app.say(d.riddle, 'es');
  };
  return (
    <button type="button" class={cx('nb__duck', !d.found && 'is-missing')} onClick={tap} disabled={!d.found && !d.riddle}>
      <span class={cx('nb__duckpic', hop > 0 && 'is-hop')} key={hop}>{src && <img src={src} alt="" draggable={false} />}{!d.found && <b aria-hidden="true">?</b>}</span>
      {d.found
        ? <><span class="nb__title">{d.name}</span><span class="nb__line">{d.costume.slice(0, 1).toUpperCase() + d.costume.slice(1)}</span></>
        : <><span class="nb__title">???</span><span class="nb__line">{d.riddle ?? 'En una isla que aún no abres.'}</span></>}
    </button>
  );
}

export function SecretsTab() {
  const app = useApp();
  const pid = useProfileId();
  const book = useSave((s, env) => (pid ? secretBook(s, env, pid) : null), [pid]);
  const [page, setPage] = useState<'secrets' | 'ducks'>('secrets');
  if (!book?.open) return null;
  const turn = (p: 'secrets' | 'ducks'): void => { if (p !== page) { app.audio.sfx('page'); setPage(p); } };
  return (
    <div class="nb">
      <div class="nb__marks" role="tablist" aria-label="Páginas de la libreta">
        <button type="button" role="tab" aria-selected={page === 'secrets'} class="nb__mark" onClick={() => turn('secrets')}><Icon name="eye" size={26} />Secretos<b>{book.found.length}/{book.total}</b></button>
        <button type="button" role="tab" aria-selected={page === 'ducks'} class="nb__mark is-ducks" onClick={() => turn('ducks')}><Icon name="water" size={26} />Patitos<b>{book.ducksFound}/{book.ducks.length}</b></button>
      </div>
      <div class="nb__book" key={page}>
        {page === 'secrets' ? (
          <>
            {book.found.length > 0 && <div class="nb__stamps">{book.found.map((s, i) => <Stamp key={s.id} s={s} i={i} />)}</div>}
            {book.next.length > 0 && <h3 class="nb__head">Dicen por ahí…</h3>}
            <ul class="nb__riddles">
              {book.next.map(r => (
                <li key={r.id}>
                  <button type="button" class="nb__riddle" onClick={() => { uiSound('tap'); app.say(r.riddle, 'es'); }}>
                    <span class="nb__q" aria-hidden="true">?</span>
                    <span class="nb__rtext">«{r.riddle}»{r.boots && <span class="nb__boots"><span aria-hidden="true">{Array.from({ length: r.boots.of }, (_, i) => <i key={i} class={i < r.boots!.n ? 'is-on' : ''} />)}</span>{r.boots.n} de {r.boots.of} botas</span>}</span>
                    <Icon name="speaker" size={24} mono />
                  </button>
                </li>
              ))}
            </ul>
            {book.hidden > 0 && <div class="nb__hidden" aria-label={`Faltan ${book.hidden} más`}>{Array.from({ length: book.hidden }, (_, i) => <span key={i} style={{ '--tilt': `${[4, -6, 2, -3, 6][i % 5]}deg` } as Record<string, string>} aria-hidden="true">???</span>)}</div>}
            {book.found.length === book.total && <p class="nb__all">¡Ya los sabes todos! Shhh…</p>}
          </>
        ) : (
          <>
            <p class="nb__lead">{book.ducksFound === book.ducks.length ? '¡Están los doce! Busca al Pato Enorme en la bahía.' : 'Los que encuentras nadan en el estanque de Isla Shimu.'}</p>
            <div class="nb__ducks">{book.ducks.map((d, i) => <Duck key={d.id} d={d} i={i} />)}</div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Álbum → Fotos: a scrapbook with the photos of the Modo foto, the newest first, each held by a strip of washi tape.
 * Touching one opens it big on a dim lilac page: arrows or a finger to the next one, and "Borrar" with a question first.
 * The pictures are only on this device (src/app/photos.ts) and nothing here takes them out of it.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { useApp, usePhotos, useProfileId, useUi, type PhotoInfo } from '../../app/context';
import { Button, ConfirmDialog, Icon, IconButton, Sheet, Spinner, cx, uiSound } from '../../kit';
import { Print, Tape, dateOf, islandOf, titleOf, tiltOf, usePicture, whoOf } from './prints';

/** The photos this page has already shown since the game was opened: the others drop from higher up. */
const shown = new Set<string>();
const JUST_NOW = 10 * 60 * 1000;

/** "12 de 40", for the Álbum's header. */
export function PhotosCount() {
  const { photos } = useApp(), n = usePhotos(useProfileId()).length;
  return <span class="s-album__total pf-count" aria-label={`Tienes ${n} de ${photos.max} fotos`}><Icon name="camera" size={22} />{n} de {photos.max}</span>;
}

export function PhotosTab() {
  const app = useApp();
  const pid = useProfileId();
  const list = usePhotos(pid);
  const live = useUi(s => s.stack[s.stack.length - 1]?.id === 'album'); // (the camera opens on top of the Álbum)
  const [open, setOpen] = useState<string | null>(null);
  const now = app.game.clock.now();
  useEffect(() => { if (live) for (const p of list) shown.add(p.id); }, [live, list]);

  const state = app.photos.state();
  if (state === 'loading') return <div class="pf pf--wait"><Spinner size="lg" label="Buscando tus fotos…" showLabel /></div>;
  // from the camera's own button the camera is still there, under the Álbum
  const shoot = (): void => { if (app.ui.isOpen('photo')) app.ui.close(); else app.ui.open('photo', {}); };
  const note = <p class="pf__note"><Icon name="info" size={20} />{state === 'memory' ? 'Aquí las fotos duran hasta que cierres el juego.' : 'Las fotos se guardan solo en este dispositivo.'}</p>;

  if (!list.length) {
    return (
      <section class="pf pf--empty">
        <span class="pf-blank" aria-hidden="true"><i /><i /><Camera /></span>
        <h3 class="pf__title">Aún no hay fotos</h3>
        <p class="pf__text">Invita a tus amigos, elige una pose y ¡sonríe!</p>
        <Button size="lg" icon="camera" onClick={shoot}>Tomar una foto</Button>
        {note}
      </section>
    );
  }
  const full = list.length >= app.photos.max;
  return (
    <section class="pf" aria-label="Mis fotos">
      {full && <p class="pf__full"><Icon name="camera" size={26} />¡Llenaste el Álbum! Borra una foto para guardar otra.</p>}
      <div class="pf__grid">
        {/* the first print of the page is the one still to be taken */}
        {!full && <button type="button" class="pf-add" onClick={() => { uiSound('open'); shoot(); }}><span class="pf-add__pic"><Icon name="camera" size={54} /></span><span class="pf-print__name">Tomar una foto</span></button>}
        {list.map((p, i) => <Print key={p.id} p={p} index={i} live={live} isNew={!shown.has(p.id) && Math.abs(now - p.at) < JUST_NOW} onOpen={() => { uiSound('tap'); setOpen(p.id); }} />)}
      </div>
      {note}
      <Viewer list={list} at={open} onTurn={setOpen} onClose={() => setOpen(null)} />
    </section>
  );
}

/* ── one photo, big ────────────────────────────────────────────────────── */

const SWIPE = 52;

function Viewer({ list, at, onTurn, onClose }: { list: readonly PhotoInfo[]; at: string | null; onTurn: (id: string | null) => void; onClose: () => void }) {
  const app = useApp();
  const last = useRef<PhotoInfo | null>(null); // (what is on the page while it closes)
  const i = list.findIndex(p => p.id === at), p = list[i] ?? null;
  if (p) last.current = p;
  const see = p ?? last.current;
  const [from, setFrom] = useState<'open' | 'next' | 'back'>('open');
  const [ask, setAsk] = useState(false);
  const turn = (by: 1 | -1): boolean => {
    const to = list[i + by];
    if (!p || !to || ask) return false;
    app.audio.sfx('page');
    setFrom(by === 1 ? 'next' : 'back');
    onTurn(to.id);
    return true;
  };
  useEffect(() => { if (!at) setFrom('open'); }, [at]);
  // the ones beside it, ready for when it turns
  useEffect(() => { if (p) for (const by of [-1, 1]) { const to = list[i + by]; if (to) void app.photos.url(to.id, 'full'); } }, [p?.id]);
  useEffect(() => {
    if (!p) return;
    const key = (e: KeyboardEvent): void => { if (e.key === 'ArrowRight') turn(1); else if (e.key === 'ArrowLeft') turn(-1); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const remove = (): void => {
    if (!p) return;
    const next = list[i + 1] ?? list[i - 1];
    setAsk(false);
    setFrom(list[i + 1] ? 'next' : 'back');
    onTurn(next?.id ?? null);
    void app.photos.remove(p.id);
  };
  return (
    <>
      <Sheet open={!!p} onClose={onClose} label="Foto en grande" hideClose class="pf-big">
        {see && (
          <div class="pf-big__in">
            <span class="pf-big__count">{Math.max(0, i) + 1} de {list.length}</span>
            <IconButton icon="close" label="Cerrar" onClick={onClose} sound={false} class="pf-big__close" />
            <Big key={see.id} p={see} from={from} onSwipe={turn} />
            <div class="pf-big__words">
              <p class="pf-big__where">{[...new Set([titleOf(app, see), islandOf(app, see)])].filter(Boolean).join(', ')}</p>
              <p class="pf-big__when">{dateOf(see, app.game.clock.now())}</p>
              {see.who.length > 0 && <p class="pf-big__who">{whoOf(see)}</p>}
            </div>
            <div class="pf-big__nav">
              <IconButton icon="back" label="La foto de antes" onClick={() => turn(-1)} sound={false} disabled={i <= 0} />
              <Button variant="secondary" icon="trash" onClick={() => setAsk(true)}>Borrar</Button>
              <IconButton icon="next" label="La foto que sigue" onClick={() => turn(1)} sound={false} disabled={i < 0 || i >= list.length - 1} />
            </div>
          </div>
        )}
      </Sheet>
      <ConfirmDialog open={ask && !!p} title="¿Borrar esta foto?" icon="trash" iconTone="coral" message="Ya no se podrá recuperar." confirmLabel="Borrar" confirmIcon="trash" confirmVariant="warn" cancelLabel="Mejor la dejo"
        onConfirm={remove} onCancel={() => setAsk(false)} />
    </>
  );
}

/** The print, following the finger. The little picture is there at once, and the big one fades in over it. */
function Big({ p, from, onSwipe }: { p: PhotoInfo; from: 'open' | 'next' | 'back'; onSwipe: (by: 1 | -1) => boolean }) {
  const small = usePicture(p.id, 'small'), full = usePicture(p.id, 'full');
  const [seen, setSeen] = useState(false), [dx, setDx] = useState(0);
  const drag = useRef<{ id: number; x: number } | null>(null);
  const end = (e: PointerEvent): void => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const by = e.clientX - d.x;
    if (e.type === 'pointerup' && Math.abs(by) > SWIPE && onSwipe(by < 0 ? 1 : -1)) return;
    setDx(0);
  };
  return (
    <div class={cx('pf-big__print', `from-${from}`)}
      onPointerDown={e => { if (drag.current) return; drag.current = { id: e.pointerId, x: e.clientX }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (drag.current?.id === e.pointerId) setDx(e.clientX - drag.current.x); }}
      onPointerUp={end} onPointerCancel={end}>
      <div class={cx('pf-big__move', dx === 0 && 'is-still')} style={{ transform: `translateX(${dx * 0.7}px) rotate(${tiltOf(p.id) * 0.4 + dx * 0.012}deg)` }}>
        <span class="pf-paper">
          <span class={cx('pf-pic', small === null && full === null && 'is-gone')}>
            {small === null && full === null && <Icon name="camera" size={72} />}
            {small && <img src={small} alt="" draggable={false} class="is-in" />}
            {full && <img src={full} alt="" draggable={false} class={seen ? 'is-in' : ''} onLoad={() => setSeen(true)} />}
          </span>
        </span>
        <Tape id={p.id} />
      </div>
    </div>
  );
}

/** The camera of the empty page. */
function Camera() {
  return (
    <svg viewBox="0 0 160 130" class="pf-camera">
      <path d="M30 44C6 40 10 10 34 14s26 34 46 32" fill="none" stroke="#C9B4F4" stroke-width="6" stroke-linecap="round" />
      <path d="M58 26h44c5 0 7 3 9 7l5 9H44l5-9c2-4 4-7 9-7Z" fill="#FFB9D2" stroke="#4A3B5C" stroke-width="4" stroke-linejoin="round" />
      <rect x="16" y="40" width="128" height="80" rx="22" fill="#FF9CC0" stroke="#4A3B5C" stroke-width="4" />
      <path d="M18 88h124v10c0 11-9 20-20 20H38c-11 0-20-9-20-20Z" fill="#E86A9E" opacity=".45" />
      <path d="M30 50h42" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".65" />
      <rect x="112" y="51" width="19" height="13" rx="6.5" fill="#FFE27A" stroke="#4A3B5C" stroke-width="3.5" />
      <circle cx="80" cy="80" r="31" fill="#FFF6E4" stroke="#4A3B5C" stroke-width="4" />
      <circle cx="80" cy="80" r="21" fill="#A8DDF5" stroke="#4A3B5C" stroke-width="3.5" />
      <path d="M80 92c-9-6-12-10-12-15 0-7 9-9 12-3 3-6 12-4 12 3 0 5-3 9-12 15Z" fill="#fff" />
      <circle cx="69" cy="68" r="4" fill="#fff" opacity=".9" />
      <path d="M140 8c1.600 8 4 10.500 12 12-8 1.600-10.400 4-12 12-1.600-8-4-10.400-12-12 8-1.500 10.400-4 12-12Z" fill="#FFE27A" stroke="#F7B94C" stroke-width="2.500" stroke-linejoin="round" class="pf-camera__flash" />
      <circle cx="31" cy="69" r="5" fill="#FFE9B8" stroke="#4A3B5C" stroke-width="3" />
    </svg>
  );
}

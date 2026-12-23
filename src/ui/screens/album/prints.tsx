/**
 * The photos of the Modo foto as things of paper: their address, their words, and a print with its strip of washi tape.
 * Used by the Álbum (./PhotosTab.tsx) and by the parents' page (../parent/PhotosRow.tsx).
 */
import { useEffect, useState } from 'preact/hooks';
import { useApp, type App, type PhotoInfo } from '../../app/context';
import { Icon, cx } from '../../kit';
import './photos.css';

/** The address of a picture: undefined while it is read, null when it is gone. */
export function usePicture(id: string | null, size: 'small' | 'full'): string | null | undefined {
  const { photos } = useApp();
  const [got, setGot] = useState<{ id: string | null; url: string | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let on = true;
    void photos.url(id, size).then(url => { if (on) setGot({ id, url }); }, () => { if (on) setGot({ id, url: null }); });
    return () => { on = false; };
  }, [id, size]);
  return got?.id === id ? got.url : undefined;
}

/** A number that belongs to a photo for ever: its tilt and its tape never change. */
const lot = (id: string): number => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
};
const TILTS = [-3, 1.6, -1.4, 2.8, -2.2, 0.9, -0.8, 2.2, 3, -2.7];
export const tiltOf = (id: string): number => TILTS[lot(id) % TILTS.length]!;

export const islandOf = (app: App, p: PhotoInfo): string => app.game.data.islands.find(i => i.id === p.island)?.name ?? '';
/** "Muelle", or the island. */
export const titleOf = (app: App, p: PhotoInfo): string => p.place || islandOf(app, p) || 'Mi foto';
export function dateOf(p: PhotoInfo, now: number): string {
  const d = new Date(p.at), year = d.getFullYear() !== new Date(now).getFullYear();
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}) });
}
/** "Con Tula, Coco y Lumi" ("e Iris"); '' when the player is alone in it. */
export function whoOf(p: PhotoInfo): string {
  const n = p.who.length, last = p.who[n - 1];
  if (!last) return '';
  if (n === 1) return `Con ${last}`;
  return `Con ${p.who.slice(0, -1).join(', ')} ${/^(i|í|hi|hí)(?![aeo])/i.test(last) ? 'e' : 'y'} ${last}`;
}

/** A strip of washi tape: stripes, dots, hearts, zigzag or plain. */
export function Tape({ id }: { id: string }) {
  const n = lot(id);
  return <span class={`pf-tape is-${(n >>> 4) % 5}`} style={{ '--turn': `${((n >>> 8) % 9) - 4}deg`, '--shift': `${((n >>> 12) % 21) - 10}%` } as Record<string, string>} aria-hidden="true" />;
}

/** The picture in its white paper. It fades in when it arrives. */
export function Pic({ id }: { id: string }) {
  const url = usePicture(id, 'small');
  const [seen, setSeen] = useState(false);
  return (
    <span class={cx('pf-pic', url === null && 'is-gone')}>
      {url === null && <Icon name="camera" size={44} />}
      {url && <img src={url} alt="" draggable={false} decoding="async" class={seen ? 'is-in' : ''} onLoad={() => setSeen(true)} />}
    </span>
  );
}

/** A print on the page. It drops into its place when the page is on screen; one taken a moment ago, from higher up. */
export function Print({ p, index, live, isNew, onOpen }: { p: PhotoInfo; index: number; live: boolean; isNew: boolean; onOpen: () => void }) {
  const app = useApp();
  const [down, setDown] = useState(live), [fresh] = useState(isNew);
  useEffect(() => { if (live) setDown(true); }, [live]);
  const title = titleOf(app, p);
  return (
    <button type="button" class={cx('pf-print', down ? 'is-down' : 'is-up', fresh && 'is-new')} onClick={onOpen}
      style={{ '--tilt': `${tiltOf(p.id)}deg`, animationDelay: `${fresh ? 260 : Math.min(index, 11) * 35}ms` } as Record<string, string>}
      aria-label={`Foto: ${title}, ${dateOf(p, app.game.clock.now())}. Ver en grande`}>
      <span class="pf-paper"><Pic id={p.id} /><span class={cx('pf-print__name', title.length > 15 && 'is-long')}>{title}</span></span>
      <Tape id={p.id} />
    </button>
  );
}

/** The photo that came out, to decorate: its frame, its colours and its stickers; then it is kept, or another one is taken. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { album, photoFrames, type PhotoFrameInfo } from '../../../core/selectors';
import { hasModel } from '../../../engine/models';
import { PHOTO_THINGS, PHOTO_WORDS } from '../../../data/photo';
import type { PhotoInfo } from '../../app/context';
import { useApp, useProfileId, useSave } from '../../app/context';
import { Button, ConfirmDialog, Icon, IconButton, cx, toast, uiSound } from '../../kit';
import { useStepBack } from '../gift/shared';
import { artOf, canvas, type ArtKey } from './art';
import { Board } from './Board';
import { drawPhoto, loadFrame, toJpeg, type Placed } from './compose';
import { PHOTO_FILTERS } from './filters';
import type { Caption } from './frames';
import { ArtPic, PhotoTabs, Strip, Tile, type PhotoTab, type Win } from './parts';

export interface Shot { photo: HTMLCanvasElement; say: Caption; info: Omit<PhotoInfo, 'id'> }

type TabId = 'marcos' | 'colores' | 'estampas';
const TABS: readonly PhotoTab<TabId>[] = [
  { id: 'marcos', label: 'Marcos', icon: 'frame', tone: 'honey' }, { id: 'colores', label: 'Colores', icon: 'paint', tone: 'sky' }, { id: 'estampas', label: 'Estampas', icon: 'sparkle', tone: 'berry' },
];
type Group = 'cosas' | 'palabras' | 'hallazgos' | 'premios';
/** Where the first ones land: round the edge, not on anybody's face. */
const SPOTS = [[235, 765], [770, 235], [230, 235], [775, 770], [165, 500], [838, 505], [500, 865], [500, 140]] as const;
const MOST_STICKERS = 24, SIZE = 1080, SMALL = 360;
const thing = (id: string): ArtKey => (id === 'star' && hasModel(id) ? `m:${id}` : `t:${id}`);

/** The photo in small with that frame or those colours, for a button. */
function Mini({ shot, frame, filter }: { shot: Shot; frame: string | null; filter: string | null }) {
  const app = useApp(), ref = useRef<HTMLCanvasElement>(null), px = 192;
  useEffect(() => {
    let live = true;
    const draw = (): void => { const c = ref.current?.getContext('2d'); if (c) drawPhoto(c, px, shot.photo, { frame, filter, stickers: [] }, shot.say); };
    draw();
    if (frame) void loadFrame(app.world, frame).then(() => { if (live) draw(); });
    return () => { live = false; };
  }, [shot, frame, filter]);
  return <canvas ref={ref} class="ph-mini" width={px} height={px} aria-hidden="true" />;
}

export function Decorate({ win, shot, onAgain, onKept }: { win: Win; shot: Shot; onAgain: () => void; onKept: (picture: HTMLCanvasElement, photo: PhotoInfo) => void }) {
  const app = useApp(), pid = useProfileId()!, { world, audio } = app;
  const frames = useSave((s, env) => photoFrames(s, env, pid), [pid]);
  const mine = useSave((s, env) => { const a = album(s, env, pid); return { finds: a.sections.flatMap(x => x.entries).filter(e => e.found > 0).map(e => e.item), stickers: a.stickers }; }, [pid]);
  const [tab, setTab] = useState<TabId>('marcos');
  const [frame, setFrame] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [group, setGroup] = useState<Group>('cosas');
  const [stickers, setStickers] = useState<Placed[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<'again' | 'full' | null>(null);
  const next = useRef(1), print = useRef<HTMLCanvasElement>(null), born = useRef(performance.now());
  const chosen: PhotoFrameInfo | null = frames.find(f => f.id === frame) ?? null, tint = PHOTO_FILTERS.find(f => f.id === filter) ?? null;
  const pan = (x: number): number => (x / 1000) * 1.6 - 0.8;

  // ── the photo with its frame and colours (the stickers lie on it, on their own) ──
  const px = Math.min(SIZE, Math.round(win.size * Math.min(2, window.devicePixelRatio || 1)));
  useLayoutEffect(() => {
    let live = true;
    const draw = (): void => { const c = print.current?.getContext('2d'); if (c) drawPhoto(c, px, shot.photo, { frame, filter, stickers: [] }, shot.say, true); };
    draw();
    if (frame) void loadFrame(world, frame).then(() => { if (live) draw(); });
    return () => { live = false; };
  }, [shot, frame, filter, px]);

  // ── stickers ──
  const groups = useMemo(() => ({
    cosas: PHOTO_THINGS.map(thing), palabras: PHOTO_WORDS.map(w => `w:${w.id}`), hallazgos: mine.finds.map(i => `i:${i}`), premios: mine.stickers.map(i => `i:${i}`),
  }), [mine]);
  const stick = (k: ArtKey): void => {
    if (stickers.length >= MOST_STICKERS) { audio.photo('bin'); toast({ id: 'ph-most', text: 'Ya no caben más estampas. Quita una para poner otra.', icon: 'sparkle' }); return; }
    void artOf(world, k, true).then(a => {
      if (!a) return;
      // each comes down somewhere else, a little turned; words go above and below, where they are read
      const n = next.current++, words = k[0] === 'w', free = (words ? [SPOTS[6]!, SPOTS[7]!] : SPOTS).find(([x, y]) => !stickers.some(s => Math.hypot(s.x - x, s.y - y) < 130)) ?? SPOTS[n % SPOTS.length]!, x = free[0], y = free[1];
      const w = words ? Math.min(560, 430 * Math.max(0.6, a.width / 760)) : 235 * Math.min(1.15, a.width / Math.max(a.width, a.height) + 0.08);
      setStickers(l => [...l, { n, key: k, x, y, w, turn: words ? -0.05 : (((n * 0.618) % 1) - 0.5) * 0.36 }]); setSel(n);
      audio.photo('stick', { at: pan(x) });
      const word = k[0] === 'w' ? PHOTO_WORDS.find(q => `w:${q.id}` === k) : null;
      if (word) app.say(word.text, word.lang);
    });
  };
  const change = (s: Placed): void => setStickers(l => l.map(q => (q.n === s.n ? s : q)));
  /** The one touched comes to the front. */
  const pick = (n: number | null): void => { setSel(n); if (n !== null) setStickers(l => (l[l.length - 1]?.n === n ? l : [...l.filter(q => q.n !== n), l.find(q => q.n === n)!])); };
  const off = (n: number): void => { audio.photo('peel', { at: pan(stickers.find(q => q.n === n)?.x ?? 500) }); setStickers(l => l.filter(q => q.n !== n)); setSel(null); };

  // ── frame and colours ──
  const chooseFrame = (f: PhotoFrameInfo | null): void => {
    if (f?.how && !f.have) { audio.photo('bin'); toast({ id: 'ph-how', text: `${f.name}: ${f.how.charAt(0).toLowerCase()}${f.how.slice(1)}.`, icon: 'lock' }); return; }
    audio.photo('frame'); setSel(null); setFrame(f?.id ?? null);
    if (f) app.say(f.en, 'en');
  };
  const chooseTint = (id: string | null, en: string | null): void => { audio.photo('filter'); setSel(null); setFilter(id); if (en) app.say(en, 'en'); };
  const buy = (): void => { if (!chosen || chosen.have) return; const got = app.ok(app.actions.buyPhotoFrame(chosen.id)); if (got) { audio.photo('frame'); toast({ id: 'ph-buy', text: `¡El marco “${chosen.name}” ya es tuyo!`, icon: 'frame', tone: 'honey' }); } };

  // ── keeping it ──
  const keep = async (): Promise<void> => {
    if (busy || performance.now() - born.current < 700) return;
    setBusy(true); setSel(null); audio.stopSay();
    try {
      await Promise.all([loadFrame(world, frame), ...stickers.map(s => artOf(world, s.key, true))]);
      const [full, c] = canvas(SIZE, SIZE), [small, q] = canvas(SMALL, SMALL);
      drawPhoto(c, SIZE, shot.photo, { frame, filter, stickers }, shot.say);
      q.imageSmoothingQuality = 'high'; q.drawImage(full, 0, 0, SMALL, SMALL);
      const [a, b] = await Promise.all([toJpeg(full, 0.9), toJpeg(small, 0.86)]);
      if (!a || !b) throw new Error('no picture');
      const res = await app.photos.add(shot.info, a, b);
      if (res.ok) { onKept(full, res.photo); return; }
      if (res.why === 'full') { uiSound('error'); setAsk('full'); } else toast({ id: 'ph-space', text: 'Este aparato ya no tiene espacio para más fotos.', icon: 'info', sound: 'error' });
    } catch { toast({ id: 'ph-err', text: 'No se pudo guardar. Inténtalo otra vez.', icon: 'info', sound: 'error' }); }
    setBusy(false);
  };
  const touched = !!frame || !!filter || stickers.length > 0;
  const again = (): void => { if (busy) return; if (touched) setAsk('again'); else onAgain(); };
  useStepBack(() => { again(); return true; });

  const price = chosen && !chosen.have ? chosen.price ?? null : null;
  return (
    <>
      <div class="ph-print" style={{ left: `${win.x}px`, top: `${win.y}px`, width: `${win.size}px`, height: `${win.size}px` }}>
        <canvas ref={print} width={px} height={px} aria-label="Tu foto" />
        <Board size={win.size} stickers={stickers} sel={sel} onSelect={pick} onChange={change} onOff={off} onSound={w => audio.photo(w, { at: pan(stickers.find(q => q.n === sel)?.x ?? 500) })} />
      </div>
      <div class="ph-panel is-deco">
        <div class="ph-info">
          {tab === 'estampas' ? (
            <div class="ph-groups u-no-scrollbar" role="group" aria-label="Clases de estampas">
              {([['cosas', 'Adornos', true], ['palabras', 'Palabras', true], ['hallazgos', 'Hallazgos', mine.finds.length > 0], ['premios', 'Calcomanías', mine.stickers.length > 0]] as const).filter(g => g[2]).map(([id, name]) => (
                <button key={id} type="button" class={cx('ph-group', group === id && 'is-on')} aria-pressed={group === id} onClick={() => { uiSound('tap'); setGroup(id); }}>{name}</button>
              ))}
            </div>
          ) : (
            <Named es={tab === 'marcos' ? chosen?.name ?? 'Sin marco' : tint?.name ?? 'Colores de verdad'} en={tab === 'marcos' ? chosen?.en ?? null : tint?.en ?? null} />
          )}
        </div>
        <PhotoTabs items={TABS} value={tab} onChange={setTab} label="Decorar la foto" />
        {tab === 'marcos' && (
          <Strip label="Marcos" k="marcos">
            <Tile name="Sin marco" on={!frame} onClick={() => chooseFrame(null)}><Mini shot={shot} frame={null} filter={null} /></Tile>
            {frames.map(f => (
              <Tile key={f.id} name={f.name} on={f.id === frame} off={!f.have} onClick={() => chooseFrame(f)} label={f.have ? f.name : `${f.name}. ${f.price ? `Cuesta ${f.price} perlas` : f.how ?? ''}`}
                badge={f.have ? undefined : f.price ? <><Icon name="pearl" size={18} />{f.price}</> : <Icon name="lock" size={20} />}><Mini shot={shot} frame={f.id} filter={null} /></Tile>
            ))}
          </Strip>
        )}
        {tab === 'colores' && (
          <Strip label="Colores" k="colores">
            <Tile name="Normal" on={!filter} onClick={() => chooseTint(null, null)}><Mini shot={shot} frame={null} filter={null} /></Tile>
            {PHOTO_FILTERS.map(f => <Tile key={f.id} name={f.name} on={f.id === filter} onClick={() => chooseTint(f.id, f.en)}><Mini shot={shot} frame={null} filter={f.id} /></Tile>)}
          </Strip>
        )}
        {tab === 'estampas' && (
          <Strip label="Estampas" k={group} words={group === 'palabras'}>
            {groups[group].map(k => <Tile key={k} name={null} label={labelOf(k)} wide={k[0] === 'w'} onClick={() => stick(k)}><ArtPic k={k} /></Tile>)}
          </Strip>
        )}
        <div class="ph-foot">
          <Button variant="secondary" size="lg" icon="camera" class="ph-again" onClick={again}>Otra</Button>
          {price !== null
            ? <Button tone="honey" size="lg" icon="pearl" class="ph-keep" onClick={buy} aria-label={`Comprar el marco por ${price} perlas`}>Comprar {price}</Button>
            : <Button variant="good" size="lg" icon="check" class="ph-keep" busy={busy} sound={false} onClick={() => void keep()}>¡Guardar!</Button>}
        </div>
      </div>
      <ConfirmDialog open={ask === 'again'} title="¿Tomar otra foto?" message="Esta todavía no está guardada en tu Álbum." icon="camera" iconTone="sky" confirmLabel="Tomar otra" confirmVariant="secondary" cancelLabel="Seguir con esta"
        onConfirm={() => { setAsk(null); onAgain(); }} onCancel={() => setAsk(null)} />
      <ConfirmDialog open={ask === 'full'} title="Tu Álbum está lleno" message={`Caben ${app.photos.max} fotos. Quita alguna y regresa: esta te espera aquí.`} icon="frame" iconTone="honey" confirmLabel="Abrir mi Álbum" cancelLabel="Ahora no"
        onConfirm={() => { setAsk(null); app.ui.open('album', { tab: 'photos' }); }} onCancel={() => setAsk(null)} />
    </>
  );
}

const labelOf = (k: ArtKey): string => { const w = PHOTO_WORDS.find(q => `w:${q.id}` === k); return w ? w.text : `Estampa ${k.slice(2).replace(/_/g, ' ')}`; };

/** What was chosen, with its English word and a speaker. */
export function Named({ es, en }: { es: string; en: string | null }) {
  const app = useApp();
  return (
    <span class="ph-named" key={es}>
      <b>{es}</b>{en && <span lang="en">{en}</span>}
      {en && <IconButton icon="speaker" tone="sky" size="sm" label={`Escuchar “${en}” en inglés`} onClick={() => app.say(en, 'en')} />}
    </span>
  );
}

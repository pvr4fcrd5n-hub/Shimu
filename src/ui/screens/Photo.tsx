/**
 * Modo foto (`photo`, bare over world mode 'photo'): a toy camera that covers everything but its window. What is seen
 * through the window is the photo.
 *   camera   who comes, their pose, their face and the light. On the window one finger goes round them, two come
 *            closer, and a touch on somebody gives them another pose (the world does all that and tells it back)
 *   count    "Say cheese!" and three ticks
 *   deco     the photo that came out, to decorate and keep (photo/Decorate.tsx)
 * The pictures stay on this device (`app.photos`); the rules are src/core/photo.ts. docs/GAME_DESIGN.md "Modo foto".
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { dressed } from '../../core/dye';
import type { AvatarSpec, EquippedOutfit, ProfileId } from '../../core/types';
import { PHOTO_CHEESE, PHOTO_FACES, PHOTO_LIGHTS, PHOTO_POSES } from '../../data/photo';
import type { PhotoFace, PhotoPose } from '../../engine/api';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, usePhotos, useProfile, useProfileId, useSave } from '../app/context';
import { Icon, IconButton, cx, prefersReducedMotion, toast, uiSound } from '../kit';
import { Lumi } from '../hud/Lumi';
import { useStepBack } from './gift/shared';
import { Decorate, type Shot } from './photo/Decorate';
import { Body, PhotoTabs, Pic, Strip, Tile, photoInsets, useWin, type PhotoTab } from './photo/parts';
import { people, placeNear, type Person } from './photo/people';
import './Photo.css';

type Phase = 'camera' | 'count' | 'deco';
type TabId = 'amigos' | 'poses' | 'caras' | 'luz';
type LightId = (typeof PHOTO_LIGHTS)[number]['id'];
interface Setup { pose: PhotoPose; face: PhotoFace; light: LightId; who: string[]; near: number; tab: TabId }

const TABS: readonly PhotoTab<TabId>[] = [
  { id: 'amigos', label: 'Amigos', icon: 'hug', tone: 'berry' }, { id: 'poses', label: 'Poses', icon: 'pose', tone: 'peach' }, { id: 'caras', label: 'Caras', icon: 'smile', tone: 'honey' }, { id: 'luz', label: 'Luz', icon: 'sun', tone: 'sky' },
];
const STANDING = 3, SIZE = 1080;
/** The count: when each tick comes, and the shot (ms). */
const TICKS = [350, 760, 1170], SHOT = 1560;
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** How everybody stood the last time, while the game is open. */
const last = new Map<ProfileId, Setup>();

const any = <T,>(list: readonly T[], not?: T): T => { const l = list.length > 1 ? list.filter(x => x !== not) : list; return l[Math.floor(Math.random() * l.length)]!; };

function PhotoScreen({ close }: ScreenComponentProps<'photo'>) {
  const app = useApp(), { world, audio } = app;
  const pid = useProfileId(), me = useProfile();
  const all = useSave((s, env) => (pid ? people(s, env, pid) : []), [pid]);
  const outfit = useSave(s => (pid ? dressed(s, pid) : {}), [pid]);
  const island = world.island() ?? 'shimu', islandName = app.game.data.islands.find(i => i.id === island)?.name ?? 'Isla Shimu';
  const place = useMemo(() => placeNear(island, world.playerPos()), [island]);
  const photos = usePhotos(pid);

  // the first time the pet comes along; after that, whoever was in the last one
  const [set, setSet] = useState<Setup>(() => (pid && last.get(pid)) || { pose: 'wave', face: 'auto', light: 'now', who: all.some(p => p.key === 'pet') ? ['pet'] : [], near: 0.42, tab: 'amigos' });
  const [phase, setPhase] = useState<Phase>('camera');
  const [shot, setShot] = useState<Shot | null>(null);
  const [tick, setTick] = useState(0);
  const [flash, setFlash] = useState(0);
  const [word, setWord] = useState<{ n: number; es: string; en: string | null } | null>(null);
  const winRef = useRef<HTMLDivElement>(null), albumRef = useRef<HTMLButtonElement>(null), win = useWin(winRef);
  /** The print that is on its way to the Álbum. */
  const away = useRef<HTMLCanvasElement | null>(null);
  const live = useRef({ phase, set }); live.current = { phase, set };
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, ms)); };
  useEffect(() => { audio.photo('open'); return () => { timers.current.forEach(clearTimeout); audio.stopSay(); }; }, []);

  const who = set.who.map(k => all.find(p => p.key === k)).filter((p): p is Person => !!p);
  const light = PHOTO_LIGHTS.find(l => l.id === set.light) ?? PHOTO_LIGHTS[0];
  useEffect(() => { if (pid) last.set(pid, { ...set, who: who.map(p => p.key) }); }, [set]);

  // ── the world shows it ──
  const guests = JSON.stringify(who.map(p => p.guest));
  useLayoutEffect(() => { world.setPhoto({ pose: set.pose, face: set.face, guests: who.map(p => p.guest), hour: light.hour }); }, [set.pose, set.face, guests, light.hour]);
  useEffect(() => { world.photoNear(live.current.set.near); }, []);
  const tell = (es: string, en: string | null, say = true): void => { setWord(w => ({ n: (w?.n ?? 0) + 1, es, en })); if (en && say) app.say(en, 'en'); };
  useEffect(() => {
    const offs = [
      world.on('photoNear', ({ k }) => { setSet(s => ({ ...s, near: k })); }),
      world.on('photoTap', ({ id, pose }) => {
        const p = PHOTO_POSES.find(q => q.id === pose), name = id === 'me' ? null : all.find(q => q.guest.id === id)?.name;
        audio.photo('pose'); if (p) tell(name ? `${name}: ${p.name}` : p.name, p.en);
      }),
    ];
    return () => offs.forEach(f => f());
  }, [all]);

  // ── who, how, where the light comes from ──
  const busy = phase !== 'camera';
  const invite = (p: Person): void => {
    if (busy) return;
    const on = set.who.includes(p.key);
    let next = on ? set.who.filter(k => k !== p.key) : [...set.who, p.key];
    // a fourth one takes the place of whoever came first
    const standing = next.filter(k => all.find(q => q.key === k)?.stands);
    if (standing.length > STANDING) next = next.filter(k => k !== standing[0]);
    audio.photo(on ? 'bin' : 'pose'); setSet(s => ({ ...s, who: next })); tell(on ? `Adiós, ${p.name}` : `¡Llegó ${p.name}!`, null);
  };
  const pose = (p: (typeof PHOTO_POSES)[number]): void => { if (busy) return; audio.photo('pose'); setSet(s => ({ ...s, pose: p.id })); if (set.pose === p.id) world.setPhoto({ pose: p.id, face: set.face, guests: who.map(q => q.guest), hour: light.hour }); tell(p.name, p.en); };
  const face = (f: (typeof PHOTO_FACES)[number]): void => { if (busy) return; audio.photo('face'); setSet(s => ({ ...s, face: f.id })); tell(f.name, f.en); };
  const shine = (l: (typeof PHOTO_LIGHTS)[number]): void => { if (busy) return; audio.photo('light'); setSet(s => ({ ...s, light: l.id })); tell(l.name, l.en); };
  const nearer = (k: number): void => { if (busy) return; const v = Math.min(1, Math.max(0, k)); world.photoNear(v); setSet(s => ({ ...s, near: v })); };
  const surprise = (): void => {
    if (busy) return;
    const p = any(PHOTO_POSES, PHOTO_POSES.find(q => q.id === set.pose)), friends = all.filter(q => q.stands);
    const come = set.who.some(k => all.find(q => q.key === k)?.stands) || !friends.length ? set.who : [...set.who, any(friends).key];
    audio.photo('shake'); setSet(s => ({ ...s, pose: p.id, face: Math.random() < 0.6 ? 'auto' : any(PHOTO_FACES).id, who: come })); tell(p.name, p.en);
  };

  // ── the shot ──
  const shoot = (): void => {
    if (busy || !win || !me || !pid) return;
    setPhase('count'); setTick(0); app.say(PHOTO_CHEESE, 'en');
    TICKS.forEach((ms, i) => later(ms, () => { audio.photo('tick', { hard: (i + 1) / 3 }); setTick(i + 1); }));
    later(SHOT, () => {
      const photo = world.snapPhoto({ x: win.x, y: win.y, size: win.size }, SIZE);
      audio.photo('shutter'); setTick(0); setWord(null);
      if (!photo) { setPhase('camera'); toast({ id: 'ph-none', text: 'La foto no salió. Inténtalo otra vez.', icon: 'camera', sound: 'error' }); return; }
      const now = new Date();
      setFlash(f => f + 1);
      setShot({ photo, say: { place: place ?? islandName, date: `${now.getDate()} de ${MONTHS[now.getMonth()]}` }, info: { profile: pid, at: now.getTime(), island, place, who: who.map(p => p.name) } });
      setPhase('deco'); later(160, () => audio.photo('print'));
    });
  };

  /** It is in the Álbum: the print flies to its button, and the friends in it are happy. */
  const kept = (picture: HTMLCanvasElement): void => {
    const now = new Date(), got = app.ok(app.actions.takePhoto({
      island, npcs: who.flatMap(p => (p.npc ? [p.npc] : [])), siblings: who.flatMap(p => (p.sibling ? [p.sibling] : [])), pet: set.who.includes('pet'), lumi: set.who.includes('lumi'), hour: light.hour ?? now.getHours() + now.getMinutes() / 60,
    }));
    audio.photo('keep'); setPhase('camera'); setShot(null);
    away.current = picture;
    const names = (got?.closer ?? []).map(id => app.game.data.npcs[id]?.name ?? '').filter(Boolean);
    toast({ id: 'ph-kept', text: got?.first ? '¡Tu primera foto! Está en tu Álbum.' : names.length ? `¡Guardada! A ${names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : names[0]} le${names.length > 1 ? 's' : ''} encantó.` : '¡Guardada en tu Álbum!', icon: 'heart', tone: 'berry' });
  };

  // (the Álbum's button is there again only once the camera is)
  useLayoutEffect(() => { const p = away.current; away.current = null; if (p && win && albumRef.current && !prefersReducedMotion()) fly(p, win, albumRef.current); }, [phase]);
  useStepBack(() => phase === 'count');
  if (!me || !pid) return null;
  const top = (
    <header class="ph-top">
      <IconButton icon="close" label="Cerrar la cámara" tone="paper" size="md" sound={false} disabled={phase === 'count'} onClick={() => { audio.photo('close'); close(); }} />
      <span class="ph-place"><Icon name={phase === 'deco' ? 'paint' : 'pin'} size={24} /><b>{phase === 'deco' ? 'Decora tu foto' : place ?? islandName}</b></span>
      <i class={cx('ph-lamp', phase === 'count' && 'is-on')} aria-hidden="true" />
    </header>
  );
  return (
    <div class={cx('ph', `is-${phase}`)}>
      {win && <Body win={win} />}
      {top}
      <div class="ph-win" ref={winRef} data-toast-in="">
        {phase === 'count' ? <span class="ph-cheese" lang="en">{PHOTO_CHEESE}</span>
          : phase === 'camera' && word ? <span class="ph-word" key={word.n} aria-live="polite"><b>{word.es}</b>{word.en && <span lang="en">{word.en}</span>}</span>
          : phase === 'camera' && !photos.length ? <span class="ph-word is-hint">Un dedo gira la cámara. ¡Toca a alguien para cambiar su pose!</span> : null}
      </div>
      {phase === 'deco' && shot && win
        ? <Decorate win={win} shot={shot} onAgain={() => { audio.photo('bin'); setPhase('camera'); setShot(null); }} onKept={kept} />
        : (
          <div class="ph-panel" inert={phase === 'count' || undefined}>
            <div class="ph-near">
              <IconButton icon="minus" label="Más lejos" tone="paper" size="sm" sound={false} onClick={() => { audio.photo('focus'); nearer(set.near - 0.16); }} />
              <input class="k-slider__input" type="range" min={0} max={1} step={0.01} value={set.near} aria-label="Qué tan cerca" style={{ '--p': `${set.near * 100}%` } as Record<string, string>} onInput={e => nearer(Number(e.currentTarget.value))} onChange={() => audio.photo('focus')} />
              <IconButton icon="plus" label="Más cerca" tone="paper" size="sm" sound={false} onClick={() => { audio.photo('focus'); nearer(set.near + 0.16); }} />
            </div>
            <PhotoTabs items={TABS} value={set.tab} onChange={tab => setSet(s => ({ ...s, tab }))} label="La foto" />
            {set.tab === 'amigos' && <Strip label="Quién sale" k="amigos">{all.map(p => <Tile key={p.key} name={p.name} on={set.who.includes(p.key)} badge={set.who.includes(p.key) ? <Icon name="check" size={18} mono /> : undefined} onClick={() => invite(p)}>{p.face ? <Pic req={p.face} round /> : <span class="ph-lumi"><Lumi size={58} bob={false} /></span>}</Tile>)}</Strip>}
            {set.tab === 'poses' && <Strip label="Poses" k="poses">{PHOTO_POSES.map(p => <Tile key={p.id} name={p.name} on={set.pose === p.id} onClick={() => pose(p)}><Doll avatar={me.avatar} outfit={outfit} pose={p.id} /></Tile>)}</Strip>}
            {set.tab === 'caras' && <Strip label="Caras" k="caras">{PHOTO_FACES.map(f => <Tile key={f.id} name={f.name} on={set.face === f.id} onClick={() => face(f)}>{f.id === 'auto' ? <span class="ph-auto"><Icon name="pose" size={46} /></span> : <Doll avatar={me.avatar} outfit={outfit} mood={f.id} />}</Tile>)}</Strip>}
            {set.tab === 'luz' && <Strip label="Luz" k="luz">{PHOTO_LIGHTS.map(l => <Tile key={l.id} name={l.name} on={set.light === l.id} onClick={() => shine(l)}><span class={`ph-sky is-${l.id}`}><Icon name={l.id === 'now' ? 'clock' : l.id === 'night' ? 'moon' : l.id === 'evening' ? 'star' : 'sun'} size={l.id === 'now' ? 40 : l.id === 'evening' ? 30 : 44} /><i /></span></Tile>)}</Strip>}
            <div class="ph-foot">
              <button ref={albumRef} type="button" class="ph-album" onClick={() => { uiSound('open'); app.ui.open('album', { tab: 'photos' }); }} aria-label={`Mi Álbum de fotos: ${photos.length}`}>
                <LastPhoto id={photos[0]?.id ?? null} /><span>Álbum</span>
              </button>
              <button type="button" class={cx('ph-shutter', phase === 'count' && 'is-count')} onClick={shoot} aria-label="Tomar la foto"><i class="ph-shutter__ring" aria-hidden="true" /><span>{tick ? 4 - tick : <Icon name="camera" size={42} />}</span></button>
              <button type="button" class="ph-dice" onClick={surprise} aria-label="Sorpresa: otra pose"><Icon name="dice" size={40} /><span>Sorpresa</span></button>
            </div>
          </div>
        )}
      {flash > 0 && win && <i class="ph-flash" key={flash} style={{ left: `${win.x}px`, top: `${win.y}px`, width: `${win.size}px`, height: `${win.size}px` }} aria-hidden="true" />}
    </div>
  );
}

const Doll = ({ avatar, outfit, pose, mood }: { avatar: AvatarSpec; outfit: EquippedOutfit; pose?: PhotoPose; mood?: Exclude<PhotoFace, 'auto'> }) =>
  <Pic req={pose ? { kind: 'posing', avatar, outfit, pose, size: 190 } : { kind: 'posing', avatar, outfit, mood: mood ?? 'smile', size: 190 }} />;

/** The last photo of the Álbum, as a little print. */
function LastPhoto({ id }: { id: string | null }) {
  const app = useApp();
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let on = true; if (!id) { setSrc(null); return; } void app.photos.url(id, 'small').then(u => { if (on) setSrc(u); }); return () => { on = false; }; }, [id]);
  return <span class={cx('ph-last', src && 'has-photo')} key={id ?? 'none'}>{src ? <img src={src} alt="" draggable={false} /> : <Icon name="frame" size={34} />}</span>;
}

/** The print flies from the window to the Álbum's button. */
function fly(picture: HTMLCanvasElement, from: { x: number; y: number; size: number }, to: HTMLElement): void {
  const t = to.getBoundingClientRect(), k = 46 / from.size, dx = t.left + t.width / 2 - from.x - from.size / 2, dy = t.top + 30 - from.y - from.size / 2;
  picture.className = 'ph-fly'; picture.style.cssText = `left:${from.x}px;top:${from.y}px;width:${from.size}px;height:${from.size}px`;
  document.body.append(picture);
  const done = (): void => picture.remove();
  try {
    picture.animate([
      { transform: 'none', borderRadius: '26px' }, { transform: `translate(${dx * 0.18}px, ${dy * 0.1 - from.size * 0.06}px) scale(0.72) rotate(-7deg)`, offset: 0.36 }, { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(-6deg)`, borderRadius: '60px', opacity: 1, offset: 0.94 }, { transform: `translate(${dx}px, ${dy}px) scale(${k * 0.7}) rotate(-6deg)`, opacity: 0 },
    ], { duration: 760, easing: 'cubic-bezier(.45,.05,.35,1)' }).onfinish = done;
  } catch { done(); }
  setTimeout(done, 1200);
}

defineScreen({ id: 'photo', layout: 'bare', world: 'photo', insets: photoInsets, component: PhotoScreen });

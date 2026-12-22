/**
 * Mapas del tesoro (`maps`, bare over the island): Capitán Brisa's treasure maps
 * (docs/GAME_DESIGN.md "Mapas del tesoro").
 *   card   his ten maps on a string: solved, the next one sealed, the rest rolled
 *   map    the map unrolls over the island, with its clue in big letters
 *   hunt   the player walks about; "Cavar" digs where they stand; the little scroll opens the map again
 *   chest  the hole was the right one: the chest comes out (the world tells it, `mapsMoment`)
 *   end    the treasure, its name in both languages, the paw on the map and the prize
 * The game told to core is only the won one, the moment the right hole is dug. Whatever way this
 * screen goes away, the island is as it was (`world.setMaps(null)`).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { AvatarSpec, EquippedOutfit, Reward } from '../../core/types';
import { CONFIG } from '../../core/config';
import type { GameResult } from '../../core/games';
import { cellAt, dealMap, heatOf, stepsFrom, surpriseLevel, type Heat, type Leg, type Spot2, type TreasureMap } from '../../core/maps';
import { houses, maps as mapsOf } from '../../core/selectors';
import { createRng } from '../../core/util/rng';
import { itemDef, itemEnglish } from '../../data';
import { SHIMU } from '../../data/islands/shimu';
import { DIR_ES, HEAT_WORDS, MAPS, MAPS_HELLO, MAPS_HOST, MAPS_SAY, MAP_PLACES, SILLY_FINDS, clueHelp, clueShort, clueText, type MapPlace } from '../../data/maps';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { ActionButton, Button, ConfirmDialog, Icon, IconButton, confetti, cx, prefersReducedMotion, uiSound, type IconName } from '../kit';
import { Joystick } from '../hud/Joystick';
import { BOX_ICON, BOX_NAME } from './quests/shared';
import { OpenMap, PawStamp, RolledMap, Rope, Scroll } from './maps/bits';
import { drawMap, fromPaper, onPaper, ringPlaces } from './maps/draw';
import './Maps.css';

/** The map unrolls and rolls up again (ms); what a wrong hole says stays this long. */
const ROLL_MS = 620, WORD_MS = 2600;

type Phase = 'card' | 'map' | 'hunt' | 'chest' | 'end';
interface Round { map: TreasureMap; surprise: boolean }
type Silly = (typeof SILLY_FINDS)[number];
type Bubble = { kind: 'tip'; text: string } | { kind: 'silly'; silly: Silly } | null;

const newSeed = (): number => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
const treasureOf = (level: number): string => CONFIG.maps.treasures[level - 1]!;

function MapsScreen({ props, close }: ScreenComponentProps<'maps'>) {
  const app = useApp();
  const { world, ui, audio } = app;
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? mapsOf(s, env, pid) : null), [pid]);
  const me = useSave(s => (pid && s.profiles[pid] ? { avatar: s.profiles[pid]!.avatar, outfit: s.profiles[pid]!.outfit } : null), [pid]);
  const lots = useSave((s, env) => (pid ? lotRoofs(houses(s, env, pid)) : {}), [pid]);
  const [phase, setPhase] = useState<Phase>('card');
  const [round, setRound] = useState<Round | null>(null);
  const [rolling, setRolling] = useState(false);
  /** Where the player stood when the map was opened. */
  const [here, setHere] = useState<Spot2>({ x: 0, z: 0 });
  const [hunting, setHunting] = useState(false);
  const [wrong, setWrong] = useState(0);
  const [heat, setHeat] = useState<Exclude<Heat, 'here'> | null>(null);
  const [bubble, setBubble] = useState<Bubble>(null);
  const [steps, setSteps] = useState<Leg[] | null>(null);
  const [cell, setCell] = useState<string | null>(null);
  const [canDig, setCanDig] = useState(false);
  const [ask, setAsk] = useState(false);
  const [res, setRes] = useState<GameResult<'maps'> | null>(null);
  const last = useRef<Spot2 | null>(null);
  const sillies = useRef<Silly[]>([]);
  const timers = useRef<number[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLElement>(null);
  // the world's events are heard once: they read the newest state from here
  const heard = useRef(''); // the counted steps that already sounded
  const now = useRef({ phase, round, wrong });
  now.current = { phase, round, wrong };

  const brisa = (es: string): void => app.say(es, 'es', { who: MAPS_HOST });
  const later = (fn: () => void, ms: number): void => { timers.current.push(window.setTimeout(fn, ms)); };
  const clear = (): void => { for (const t of timers.current.splice(0)) window.clearTimeout(t); };
  const sayClue = (m: TreasureMap): void => { const t = clueText(m.clue); if (t.en) app.say(t.en, 'en'); else brisa(t.es); };

  useLayoutEffect(() => () => { clear(); world.setMaps(null); ui.set({ walk: false, cover: null }); }, []);

  // ── what of the island is covered ──
  useLayoutEffect(() => {
    const measure = (): void => {
      const w = window.innerWidth, h = window.innerHeight, r = panel.current?.getBoundingClientRect();
      if (phase === 'hunt') ui.set({ cover: { top: Math.round((top.current?.getBoundingClientRect().bottom ?? 0) * 0.7) } });
      else if ((phase === 'card' || phase === 'end') && r) ui.set({ cover: r.left > w * 0.3 && w > h ? { right: Math.round(w - r.left) } : { bottom: Math.round(h - r.top) } });
      else if (phase === 'chest') ui.set({ cover: null });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [phase, !!res]);

  // ── the map ──
  const start = (level: number, surprise = false): void => {
    clear();
    const rng = createRng(newSeed()), at = world.playerPos();
    const map = dealMap(surprise ? surpriseLevel(rng) : level, rng, MAPS, at, last.current);
    last.current = map.at;
    sillies.current = rng.shuffle([...SILLY_FINDS]);
    audio.prepare(HEAT_ALL.map(text => ({ text, lang: 'en' })));
    world.setMaps(null);
    setRound({ map, surprise }); setWrong(0); setRes(null); setBubble(null); setHeat(null); setSteps(null); setCell(null); setHunting(false); setAsk(false);
    openMap();
    later(() => sayClue(map), prefersReducedMotion() ? 300 : ROLL_MS + 150);
  };
  useEffect(() => { if (props.level && info) start(Math.min(props.level, info.game.level)); }, []);
  const openMap = (): void => {
    setHere(world.playerPos());
    ui.set({ walk: false });
    setRolling(false);
    audio.sfx('bookOpen');
    setPhase('map');
  };
  const search = (): void => {
    if (!round || rolling) return;
    if (!hunting) {
      const { map } = round, M = CONFIG.maps;
      world.setMaps({ at: map.at, flag: map.flag, flagReach: M.flag, step: M.step, taps: M.taps, glint: map.clue.kind === 'grid', near: M.glint, calm: prefersReducedMotion() });
      setHunting(true);
    }
    audio.sfx('page');
    setRolling(true);
    later(() => { ui.set({ walk: true }); setRolling(false); setPhase('hunt'); }, prefersReducedMotion() ? 160 : ROLL_MS - 160);
  };

  // ── digging ──
  const tell = (b: Bubble, ms: number): void => { setBubble(b); later(() => setBubble(cur => (cur === b ? null : cur)), ms); };
  const dig = (): void => { audio.sfx('dig', { pitch: 0.92 + Math.random() * 0.16 }); world.maps({ op: 'dig' }); };
  const hole = (h: { x: number; z: number; px: number; pz: number }): void => {
    const g = now.current;
    if (!g.round || g.phase === 'chest' || g.phase === 'end') return;
    const { map } = g.round, rank = { here: 0, hot: 1, warm: 2, cold: 3 };
    // generous: what counts is the hole or the player's own feet, whichever is nearer
    const [a, b] = [heatOf(map, h.x, h.z), heatOf(map, h.px, h.pz)], got = rank[a] < rank[b] ? a : b;
    if (got === 'here') {
      // the prize is told to the game at once, whatever happens next
      const r = app.actions.winGame('maps', map.level);
      setRes(r.ok ? r.value : null);
      now.current = { ...g, phase: 'chest' };
      clear(); ui.set({ walk: false }); setHeat(null); setBubble(null); setAsk(false); setPhase('chest');
      audio.prepare([{ text: itemEnglish(treasureOf(map.level)) ?? '', lang: 'en' }]);
      world.maps({ op: 'chest', item: treasureOf(map.level) });
      return;
    }
    const n = g.wrong + 1, silly = sillies.current[(n - 1) % sillies.current.length]!;
    now.current = { ...g, wrong: n };
    setWrong(n);
    world.maps({ op: 'silly', model: silly.model, heat: got });
    audio.sfx('popUp');
    setHeat(got); app.say(HEAT_WORDS[got].en, 'en');
    later(() => setHeat(null), WORD_MS - 700);
    tell({ kind: 'silly', silly }, WORD_MS);
    later(() => { audio.sfx('giggle', { gain: 0.5 }); brisa(silly.es); }, 1050);
    if (n === CONFIG.maps.simpler) { const text = clueHelp(map.clue); later(() => { tell({ kind: 'tip', text }, 7000); brisa(text); }, WORD_MS + 300); }
    if (n === CONFIG.maps.stars) later(() => { world.maps({ op: 'stars' }); audio.sfx('magic'); tell({ kind: 'tip', text: MAPS_SAY.stars }, 4000); brisa(MAPS_SAY.stars); }, WORD_MS + 300);
  };

  useEffect(() => {
    const off = [
      world.on('mapsAt', e => {
        setCanDig(e.dig);
        const m = now.current.round?.map;
        if (!m) return;
        if (m.clue.kind === 'grid') setCell(cellAt(e.x, e.z));
        if (!m.flag) return;
        const walked = e.count ? stepsFrom(m.flag, e.x, e.z) : null;
        setSteps(walked);
        const was = heard.current; heard.current = walked ? legsText(walked) : '';
        if (e.start) { audio.sfx('chime'); tell({ kind: 'tip', text: MAPS_SAY.flag }, 2200); brisa(MAPS_SAY.flag); }
        else if (walked && heard.current !== was) audio.sfx('step', { pitch: 1 + walked.reduce((s, l) => s + l.n, 0) * 0.06 });
      }),
      world.on('mapsHole', hole),
      world.on('mapsMoment', m => {
        if (m === 'glow') audio.sfx('magic');
        else if (m === 'pop') { audio.sfx('whoosh'); audio.sfx('jump'); }
        else if (m === 'land') audio.sfx('dig', { pitch: 0.7 });
        else if (m === 'open') { audio.sfx('boxOpen'); confetti({ count: 50 }); }
        else if (m === 'rise') { audio.sfx('rare'); brisa(MAPS_SAY.chest); }
        else setPhase('end');
      }),
    ];
    return () => { for (const f of off) f(); };
  }, []);

  const leave = (): void => { audio.sfx('close'); close(); };
  if (!info || !me) return null;
  const { best, max } = info.game, done = best >= max, map = round?.map;
  const simpler = wrong >= CONFIG.maps.simpler;

  return (
    <div class="s-maps" data-phase={phase} data-level={map?.level ?? info.game.level} data-wrong={wrong} data-clue={map ? clueText(map.clue).es : ''} data-steps={steps ? legsText(steps) : undefined}>
      {phase === 'card' && <Card innerRef={panel} level={info.game.level} best={best} max={max} paid={info.game.paidToday} daily={info.daily} onSay={brisa} onOpen={start} onClose={close} />}

      {phase === 'map' && map && (
        <Chart map={map} me={me} here={here} showMe={(map.clue.kind === 'x' && map.clue.me) || simpler} ring={simpler} lots={lots} rolling={rolling} again={hunting}
          onSay={() => sayClue(map)} onPlace={p => app.say(p.en, 'en')} onSearch={search} onClose={hunting ? undefined : close} />
      )}

      {phase === 'hunt' && map && (
        <>
          <header class="s-maps__top" ref={top}>
            <button type="button" class="s-maps__ribbon" lang={clueText(map.clue).en ? 'en' : undefined} onClick={() => { uiSound('tap'); sayClue(map); }} aria-label={`Escuchar la pista: ${clueShort(map.clue)}`}>
              <span>{clueShort(map.clue)}</span><Icon name="speaker" size={22} />
            </button>
            {steps && <p class="s-maps__count" aria-live="polite"><Icon name="flag" size={24} />{steps.length ? steps.map(l => <span key={l.dir + l.n} class="s-maps__leg">{cap(DIR_ES[l.dir])} <b>{l.n}</b></span>) : <span>Da el primer paso</span>}</p>}
            {map.flag && !steps && !bubble && <p class="s-maps__count is-soft"><Icon name="flag" size={24} />{map.clue.kind === 'steps' && map.clue.place ? 'Busca el banderín' : 'Ve al banderín'}</p>}
            {cell && <p class="s-maps__count"><Icon name="paw" size={24} />Estás en <b>{cell}</b></p>}
            {bubble?.kind === 'tip' && <p class="s-maps__bubble" key={bubble.text} aria-live="polite">{bubble.text}</p>}
            {bubble?.kind === 'silly' && (
              <button type="button" class="s-maps__bubble is-silly" key={bubble.silly.model} onClick={() => { uiSound('tap'); app.say(bubble.silly.en, 'en'); }}>
                <span>{bubble.silly.es}</span><small lang="en"><Icon name="speaker" size={20} />{bubble.silly.en}</small>
              </button>
            )}
          </header>
          {heat && <div class={cx('s-maps__heat', `is-${heat}`)} aria-live="assertive"><b lang="en">{HEAT_WORDS[heat].en}</b><span>{HEAT_WORDS[heat].es}</span></div>}
          <div class="s-maps__left">
            <button type="button" class="s-maps__scroll" onClick={() => { setBubble(null); openMap(); }} aria-label="Ver el mapa"><Scroll /></button>
            <Button variant="secondary" icon="close" onClick={() => setAsk(true)}>Terminar</Button>
          </div>
          {canDig && !ask && <div class="s-maps__act"><ActionButton icon="shovel" label="Cavar" tone="honey" onClick={dig} /></div>}
          <Joystick />
        </>
      )}
      <ConfirmDialog open={ask} title="¿Terminar la búsqueda?" message="El mapa se queda con el Capitán Brisa. Puedes volver cuando quieras." icon="flag" iconTone="honey"
        confirmLabel="Terminar" confirmVariant="secondary" cancelLabel="Seguir buscando" onConfirm={leave} onCancel={() => setAsk(false)} />

      {phase === 'end' && map && (
        <End innerRef={panel} map={map} res={res} lots={lots} onSay={en => app.say(en, 'en')} onStamp={() => audio.sfx('sticker')}
          onAgain={() => start(res?.next ?? map.level, done)} onClose={close} />
      )}
    </div>
  );
}

const HEAT_ALL = Object.values(HEAT_WORDS).map(w => w.en);
const legsText = (legs: Leg[]): string => legs.map(l => `${cap(DIR_ES[l.dir])} ${l.n}`).join(' · ');

/** The roof of each casita on the map, by prop id (null = an empty lot). */
function lotRoofs(list: { lot: number; roof: string | null }[]): Record<string, string | null> {
  const doors = SHIMU.spots.filter(s => s.service === 'home');
  return Object.fromEntries(doors.map((s, i) => [s.prop ?? s.id, list[i]?.roof ?? null]));
}

// ───────────────────────────── the captain's card ─────────────────────────────

function Card({ innerRef, level, best, max, paid, daily, onSay, onOpen, onClose }: { innerRef: { current: HTMLDivElement | null }; level: number; best: number; max: number; paid: boolean; daily: Reward; onSay(es: string): void; onOpen(level: number, surprise?: boolean): void; onClose(): void }) {
  const face = useThumb({ kind: 'npc', npc: MAPS_HOST, size: 160 });
  const done = best >= max;
  const [pick, setPick] = useState(done ? 0 : level); // 0 = the surprise map
  const hello = useMemo(() => (done ? MAPS_HELLO.done : best ? MAPS_HELLO.next[Math.floor(Math.random() * MAPS_HELLO.next.length)]! : MAPS_HELLO.first), []);
  useEffect(() => onSay(hello), []);
  const row = (from: number): number[] => Array.from({ length: 5 }, (_, i) => from + i);
  return (
    <div class="s-maps__card" ref={innerRef} role="dialog" aria-label="Mapas del tesoro">
      <div class="s-maps__x"><IconButton icon="close" label="Ahora no" onClick={onClose} /></div>
      <div class="s-maps__host">
        <span class="s-maps__host-face">{face ? <img src={face} alt="" draggable={false} /> : <Icon name="map" size={40} />}</span>
        <p class="s-maps__say"><b>Mapas del tesoro</b>{hello}</p>
      </div>
      <div class="s-maps__lines" role="group" aria-label={`${best} de ${max} mapas resueltos`}>
        {[1, 6].map(from => (
          <div class="s-maps__line" key={from}>
            <Rope />
            {row(from).map(n => {
              const state = n <= best ? 'done' : n === best + 1 ? 'next' : 'later';
              return (
                <button key={n} type="button" class={cx('s-maps__peg', `is-${state}`, pick === n && 'is-on')} style={{ '--i': n }} disabled={state === 'later'} data-map={n} aria-pressed={pick === n}
                  aria-label={state === 'done' ? `Mapa ${n}: resuelto. ${itemDef(treasureOf(n))?.name ?? ''}` : state === 'next' ? `Mapa ${n}: el siguiente` : `Mapa ${n}: todavía cerrado`} onClick={() => { uiSound('tap'); setPick(n); }}>
                  {state === 'done' ? <OpenMap item={treasureOf(n)} /> : <RolledMap n={n} seal={state === 'next'} />}
                  <i>{n}</i>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p class={cx('s-maps__prize', paid && 'is-paid')}>
        {paid ? <><Icon name="check" size={18} />Premio de hoy: listo</> : <>Premio de hoy&nbsp;<Icon name="pearl" size={18} />+{daily.pearls ?? 0}&nbsp;<Icon name="xp" size={18} />+{daily.xp ?? 0}</>}
      </p>
      {done && pick > 0 && <Button variant="secondary" icon="sparkle" block onClick={() => setPick(0)}>Mejor un mapa sorpresa</Button>}
      <Button variant="primary" size="lg" icon="map" block onClick={() => (pick ? onOpen(pick) : onOpen(level, true))}>{pick ? '¡Abrir el mapa!' : 'Mapa sorpresa'}</Button>
    </div>
  );
}

// ───────────────────────────── the map ─────────────────────────────

/** The drawing on its canvas, as big as its box. */
function Drawing({ map, x, ring, small, lots, children, onTap }: { map: TreasureMap; x: boolean; ring?: boolean; /** Only to be looked at: its letters shrink with it. */ small?: boolean; lots: Record<string, string | null>; children?: preact.ComponentChildren; onTap?(p: Spot2): void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!;
    let size = 0;
    const draw = (again = false): void => {
      const w = c.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!w || (w === size && !again)) return;
      size = w;
      drawMap(c, Math.round(w * dpr), { clue: map.clue, at: map.at, flag: map.flag, lots, x, dpr: small ? 0 : dpr });
      if (ring) ringPlaces(c, map.clue);
    };
    draw();
    // the letters are drawn, so they need their font; it is almost always there already
    let on = true;
    if (!document.fonts?.check('700 20px "DynaPuff Variable"')) void document.fonts?.load('700 20px "DynaPuff Variable"').then(() => on && draw(true), () => undefined);
    const again = (): void => draw();
    window.addEventListener('resize', again);
    return () => { on = false; window.removeEventListener('resize', again); };
  }, [map, x, ring]);
  const tap = (e: MouseEvent): void => { const r = ref.current!.getBoundingClientRect(); onTap?.(fromPaper((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)); };
  return <div class="s-maps__paper"><canvas ref={ref} onClick={onTap ? tap : undefined} role="img" aria-label="Mapa de Isla Shimu" />{children}</div>;
}

const pin = (p: Spot2): { left: string; top: string } => { const { u, v } = onPaper(p); return { left: `${u * 100}%`, top: `${v * 100}%` }; };

function Chart({ map, me, here, showMe, ring, lots, rolling, again, onSay, onPlace, onSearch, onClose }: {
  map: TreasureMap; me: { avatar: AvatarSpec; outfit: EquippedOutfit }; here: Spot2; showMe: boolean; ring: boolean; lots: Record<string, string | null>; rolling: boolean; again: boolean;
  onSay(): void; onPlace(p: MapPlace): void; onSearch(): void; onClose?(): void;
}) {
  const face = useThumb(showMe ? { kind: 'avatar', avatar: me.avatar, outfit: me.outfit, size: 96, pose: 'bust' } : null);
  const [es, setEs] = useState(false);
  const [name, setName] = useState<MapPlace | null>(null);
  const t = clueText(map.clue);
  // the face stands over its point, or hangs under it when the X is up there
  const below = here.z < -14 || (map.clue.kind === 'x' && here.z < 14 && map.at.z < here.z && here.z - map.at.z < 14 && Math.abs(map.at.x - here.x) < 11);
  useEffect(() => { if (!name) return; const q = window.setTimeout(() => setName(null), 2600); return () => window.clearTimeout(q); }, [name]);
  /** A tap on a drawing says what it is. */
  const tap = (p: Spot2): void => {
    const near = MAP_PLACES.map(q => ({ q, d: Math.hypot(q.x - p.x, q.z - 1.4 - p.z) })).sort((a, b) => a.d - b.d)[0]!;
    if (near.d > 3.4) { setName(null); return; }
    uiSound('tap'); setName(near.q); onPlace(near.q);
  };
  return (
    <div class={cx('s-maps__chart', rolling && 'is-rolling')} role="dialog" aria-label="El mapa">
      <span class="s-maps__dim" />
      <div class="s-maps__sheet">
        <div class="s-maps__open">
          <Drawing map={map} x={map.clue.kind === 'x'} ring={ring} lots={lots} onTap={tap}>
            {showMe && face && <span class={cx('s-maps__me', below && 'is-under')} style={pin(here)}><img src={face} alt="" draggable={false} /><b>Tú estás aquí</b></span>}
            {name && <span class={cx('s-maps__name', name.z < -18 && 'is-under')} key={name.id} style={{ ...pin({ x: Math.min(19, Math.max(-19, name.x)), z: name.z }) }}>{cap(name.es)}<small lang="en">{name.en}</small></span>}
          </Drawing>
        </div>
        <span class="s-maps__roller is-top" /><span class="s-maps__roller is-low" />
      </div>
      <div class="s-maps__clue">
        {onClose && <div class="s-maps__x"><IconButton icon="close" label="Ahora no" onClick={onClose} /></div>}
        <span class="s-maps__level">Mapa {map.level}</span>
        <div class="s-maps__words">
          {t.en
            ? <button type="button" class="s-maps__en" onClick={() => { uiSound('tap'); setEs(true); }} aria-expanded={es}><b lang="en">{t.en}</b>{es ? <span>{t.es}</span> : <small>Toca para verla en español</small>}</button>
            : <p><b>{t.es}</b></p>}
          <IconButton icon="speaker" label="Escuchar la pista" tone="sky" onClick={onSay} />
        </div>
        {ring && <p class="s-maps__help"><Icon name="hint" size={24} />{clueHelp(map.clue)}</p>}
        <Button variant="primary" size="lg" icon="search" block onClick={onSearch}>{again ? 'Seguir buscando' : '¡A buscar!'}</Button>
      </div>
    </div>
  );
}

// ───────────────────────────── the end ─────────────────────────────

function End({ innerRef, map, res, lots, onSay, onStamp, onAgain, onClose }: { innerRef: { current: HTMLDivElement | null }; map: TreasureMap; res: GameResult<'maps'> | null; lots: Record<string, string | null>; onSay(en: string): void; onStamp(): void; onAgain(): void; onClose(): void }) {
  const item = treasureOf(map.level), en = itemEnglish(item) ?? '', spot = onPaper(map.at);
  const parts = res ? rewardParts(res.reward) : [];
  useEffect(() => { const t = window.setTimeout(onStamp, prefersReducedMotion() ? 100 : 820); return () => window.clearTimeout(t); }, []);
  return (
    <div class="s-maps__card s-maps__end" ref={innerRef} role="dialog" aria-label="¡Encontraste el tesoro!">
      <h2 class="s-maps__title">¡Encontraste el tesoro!</h2>
      <div class="s-maps__found">
        <div class="s-maps__solved"><Drawing map={map} x small lots={lots}><PawStamp class={cx('s-maps__stamp', spot.u > 0.45 && spot.v > 0.45 && 'is-left')} /></Drawing></div>
        <div class="s-maps__what">
          <b>{itemDef(item)?.name}</b>
          <button type="button" class="s-maps__chip" onClick={() => { uiSound('tap'); onSay(en); }} aria-label={`Escuchar ${en}`}><Icon name="speaker" size={22} /><span lang="en">{en}</span></button>
          <small>{res?.levelUp ? '¡Es para tu casita! Está en tus muebles.' : 'Ya está en tus muebles.'}</small>
        </div>
      </div>
      {parts.length > 0
        ? <div class="s-maps__reward">{parts.map(p => <span key={p.key}><Icon name={p.icon} size={26} />{p.text}</span>)}</div>
        : !res?.levelUp && <p class="s-maps__note">El premio de hoy ya es tuyo. ¡Mañana hay otro!</p>}
      <div class="s-maps__actions">
        <Button variant="primary" size="lg" icon="map" block onClick={onAgain}>Otro mapa</Button>
        <Button variant="secondary" size="lg" icon="check" block onClick={onClose}>Listo</Button>
      </div>
    </div>
  );
}

function rewardParts(r: Reward): { icon: IconName; text: string; key: string }[] {
  const parts: { icon: IconName; text: string; key: string }[] = [];
  if (r.pearls) parts.push({ icon: 'pearl', text: `+${r.pearls}`, key: 'p' });
  if (r.xp) parts.push({ icon: 'xp', text: `+${r.xp}`, key: 'x' });
  for (const [k, b] of (r.boxes ?? []).entries()) parts.push({ icon: BOX_ICON[b] ?? 'gift', text: BOX_NAME[b] ?? 'Caja', key: `b${k}` });
  return parts;
}

defineScreen({ id: 'maps', layout: 'bare', world: 'explore', ownsRewards: true, component: MapsScreen });

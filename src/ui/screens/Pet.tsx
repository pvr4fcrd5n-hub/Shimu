/**
 * Mi mascota (`pet`, bare over the pet's corner; world mode 'pet').
 *
 *   choose  no pet yet: four eggs to look at on the cushion, one to keep ("¡Quiero este!", asked twice)
 *   egg     the egg waits: it opens after a few more missions ("¡Abrir el huevo!")
 *   hatch   the shell opens in the world (it plays by itself when the egg's look turns into a pet)
 *   name    "¿Cómo se va a llamar?": suggestions or the child's own; it can be changed later
 *   care    Pancita / Limpieza / Alegría and Cariño on top; Comer, Bañar, Jugar and Vestir below;
 *           a caress by touching the pet; its tricks; its daily gift
 *
 * The rules are the core's (`app.actions.pet*`, src/core/pet.ts); the world only draws the cues it is
 * sent (`world.pet`), so the screen plays the same with the real scene or the stub. Nothing bad ever
 * happens to a pet, and leaving at any moment loses nothing.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PetCareResult, PetLevelUp } from '../../core/pet';
import { errorText, pet as petOf, wardrobe as wardrobeOf, type PetInfo } from '../../core/selectors';
import { drawId } from '../../core/dye';
import { PET_NEEDS, PET_SLOTS, PET_SPECIES, type ItemId, type OutfitSlot, type PetNeed, type PetSpeciesId, type PetTrick, type Reward } from '../../core/types';
import { PETS, PET_NEED_NAME, PET_TRICK_NAME } from '../../data/pets';
import type { PetCue } from '../../engine/api';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { useNow } from '../cloud/useCloud';
import { useMedia } from '../hud/util';
import { Button, ConfirmDialog, Icon, IconButton, Sheet, TextField, confetti, cx, prefersReducedMotion, uiSound, type IconName } from '../kit';
import { BOX_ICON, BOX_NAME } from './quests/shared';
import { ASKS, IDLE_HAPPY, IDLE_OK, NEED_LOOK, SAYS, SLOT_NAME, eggLook, petLookOf, petName } from './pet/model';
import './Pet.css';

/** A screen held sideways (the same tests as Pet.css) and one that is not tall (a phone, a small tablet). */
const sideways = (w: number, h: number): boolean => w > h;
const short = (h: number): boolean => h < 700;

/** A phone held sideways (Pet.css): the controls are a column on each side. */
const SIDES = '(orientation: landscape) and (max-height: 699px)';
/** A card that just slid in ignores taps for this long: the finger was busy with the pet. */
const CARD_GUARD_MS = 1000;

/** How long the world takes to play each moment (src/engine/world/pet.ts), in ms. */
const T = { eat: 2600, eatLove: 3200, rinse: 3200, play: 2900, spin: 2100, dance: 3400, hatch: 2700 } as const;
/** Rubs it takes to cover the pet in foam. */
const SCRUBS = 7;

type Touch = { kind: 'tap' | 'rub' };
interface Gain { key: number; icon: IconName; text: string }

function usePetTouch(fn: (t: Touch) => void): void {
  const app = useApp();
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => app.world.on('petTouch', t => ref.current(t)), [app]);
}

function useTimers(): (ms: number, fn: () => void) => void {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); timers.current = []; }, []);
  return (ms, fn) => { timers.current.push(setTimeout(fn, ms)); };
}

function PetScreen({ close }: ScreenComponentProps<'pet'>) {
  const app = useApp();
  const pid = useProfileId();
  // the needs go down with the clock: look again a few times a minute
  const now = useNow(20_000);
  const info = useSave((s, env) => (pid ? petOf(s, env, pid) : null), [pid, Math.floor(now / 60_000)]);
  const [candidate, setCandidate] = useState<PetSpeciesId>(PET_SPECIES[0]);
  const [hatching, setHatching] = useState(false);
  const later = useTimers();
  const cue = (c: PetCue): void => { try { app.world.pet(c); } catch { /* the world only draws */ } };

  // what stands on the cushion: the egg being looked at, or the player's own egg or pet
  const state = info?.state ?? 'none';
  const look = !info ? null : state === 'none' ? eggLook(candidate) : petLookOf(info);
  const lookKey = JSON.stringify(look);
  useEffect(() => { try { app.world.setPetScene(look); } catch { /* the world only draws */ } }, [lookKey]);
  useEffect(() => () => { cue({ op: 'idle' }); }, []);

  if (!pid || !info) return null;

  const keep = (species: PetSpeciesId): void => {
    if (!app.ok(app.actions.petChoose(species))) return;
    app.audio.sfx('success');
    cue({ op: 'wobble' });
  };
  const hatch = (): void => {
    if (!app.ok(app.actions.petHatch())) return;
    setHatching(true);
    app.audio.sfx('boxShake');
    later(1150, () => { app.audio.sfx('rare'); if (!prefersReducedMotion()) confetti({ count: 60 }); });
    later(T.hatch, () => setHatching(false));
  };

  if (state === 'none') return <Choose value={candidate} onPick={sp => { setCandidate(sp); cue({ op: 'wobble' }); }} onKeep={keep} onLeave={close} />;
  if (state === 'egg') return <EggView info={info} onHatch={hatch} onLeave={close} cue={cue} />;
  return <Care info={info} hatching={hatching} onLeave={close} cue={cue} />;
}

// ───────────────────────────── choosing an egg ─────────────────────────────

function Choose({ value, onPick, onKeep, onLeave }: { value: PetSpeciesId; onPick: (s: PetSpeciesId) => void; onKeep: (s: PetSpeciesId) => void; onLeave: () => void }) {
  const [ask, setAsk] = useState(false);
  const egg = PETS[value].egg;
  return (
    <div class="s-pet is-choose" data-state="choose" data-egg={value}>
      <div class="s-pet__top">
        <div class="s-pet__bar">
          <IconButton icon="back" label="Salir" hud onClick={onLeave} class="s-pet__exit" />
          <div class="s-pet__title k-hud">
            <b>¡Elige tu huevo!</b>
            <span>Adentro hay una mascota sorpresa.</span>
          </div>
        </div>
      </div>
      <div class="s-pet__bottom">
        <p class="s-pet__say" aria-live="polite" key={value}><b>{egg.name}.</b> {egg.hint}</p>
        <div class="s-pet__eggs" role="radiogroup" aria-label="Huevos">
          {PET_SPECIES.map(sp => <EggPick key={sp} species={sp} on={sp === value} onClick={() => { if (sp !== value) { uiSound('tap'); onPick(sp); } }} />)}
        </div>
        <Button variant="primary" size="lg" icon="heart" hud onClick={() => setAsk(true)} class="s-pet__main">¡Quiero este!</Button>
      </div>
      <ConfirmDialog
        open={ask}
        title={`¿Te quedas con el ${egg.name}?`}
        message="Vas a cuidar a la mascota que nazca. Ya no se puede cambiar por otro."
        icon="heart"
        iconTone="berry"
        confirmLabel="¡Sí, este!"
        cancelLabel="Ver los otros"
        onConfirm={() => { setAsk(false); onKeep(value); }}
        onCancel={() => setAsk(false)}
      />
    </div>
  );
}

function EggPick({ species, on, onClick }: { species: PetSpeciesId; on: boolean; onClick: () => void }) {
  const thumb = useThumb({ kind: 'pet', pet: eggLook(species), size: 160 });
  const name = PETS[species].egg.name;
  return (
    <button type="button" role="radio" aria-checked={on} aria-label={name} class={cx('s-pet__egg', on && 'is-on')} data-egg={species} onClick={onClick}>
      <span class="s-pet__egg-pic">{thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="pet" size={40} />}</span>
      <span class="s-pet__egg-name">{name.replace(/^Huevo /, '')}</span>
    </button>
  );
}

// ───────────────────────────── the egg waits ─────────────────────────────

function EggView({ info, onHatch, onLeave, cue }: { info: PetInfo; onHatch: () => void; onLeave: () => void; cue: (c: PetCue) => void }) {
  const app = useApp();
  const egg = info.egg ?? { done: 0, need: 1, ready: false };
  const def = PETS[info.species!];
  usePetTouch(() => { cue({ op: 'wobble' }); app.audio.sfx('tap', { pitch: 1.3, gain: 0.6 }); });
  const left = Math.max(0, egg.need - egg.done);
  return (
    <div class={cx('s-pet is-egg', egg.ready && 'is-ready')} data-state="egg" data-ready={egg.ready ? '' : undefined}>
      <div class="s-pet__top">
        <div class="s-pet__bar">
          <IconButton icon="back" label="Salir" hud onClick={onLeave} class="s-pet__exit" />
          <div class="s-pet__title k-hud">
            <b>{def.egg.name}</b>
            <span>{egg.ready ? '¡Ya quiere salir!' : 'Tócalo: se mueve solito.'}</span>
          </div>
        </div>
      </div>
      <div class="s-pet__bottom">
        <div class="s-pet__card k-hud" aria-live="polite">
          <div class="s-pet__pips" aria-hidden="true">
            {Array.from({ length: egg.need }, (_, i) => (
              <span key={i} class={cx('s-pet__pip', i < egg.done && 'is-done')}><Icon name={i < egg.done ? 'check' : 'quests'} size={i < egg.done ? 22 : 26} mono={i < egg.done} /></span>
            ))}
          </div>
          <p class="s-pet__text">
            {egg.ready
              ? '¡Cumpliste tus misiones! Tu mascota ya puede nacer.'
              : left === 1 ? 'Le falta 1 misión de Mi día para abrirse.' : `Le faltan ${left} misiones de Mi día para abrirse.`}
          </p>
          {egg.ready
            ? <Button variant="primary" size="lg" icon="sparkle" onClick={onHatch} class="s-pet__main s-pet__open">¡Abrir el huevo!</Button>
            : <Button variant="secondary" icon="quests" onClick={() => app.ui.open('quests', {})} class="s-pet__main">Ver Mi día</Button>}
        </div>
      </div>
    </div>
  );
}

// ───────────────────────────── caring for the pet ─────────────────────────────

function Care({ info, hatching, onLeave, cue }: { info: PetInfo; hatching: boolean; onLeave: () => void; cue: (c: PetCue) => void }) {
  const app = useApp();
  const pid = useProfileId();
  const me = useProfile();
  const reduced = prefersReducedMotion();
  const def = PETS[info.species!];
  const name = petName(info);
  const later = useTimers();

  const [busy, setBusyState] = useState<null | 'eat' | 'play' | 'trick' | 'rinse'>(null);
  const [foam, setFoamState] = useState<number | null>(null);
  const [tray, setTray] = useState<null | 'food' | 'dress'>(null);
  const [line, setLine] = useState<{ key: number; text: string } | null>(null);
  const [gains, setGains] = useState<Gain[]>([]);
  const [levelUp, setLevelUp] = useState<PetLevelUp | null>(null);
  const [gift, setGift] = useState<Reward | null>(null);
  const [naming, setNaming] = useState(false);
  const [skipName, setSkipName] = useState(false);
  const [idle] = useState(() => Math.floor(Math.random() * 12));

  const sides = useMedia(SIDES);
  const busyRef = useRef(busy);
  const foamRef = useRef(foam);
  const cardAt = useRef(0);
  const seq = useRef(0);
  const lastPat = useRef(0);
  const pats = useRef(0);
  const setBusy = (b: typeof busy): void => { busyRef.current = b; setBusyState(b); };
  const setFoam = (f: number | null): void => { foamRef.current = f; setFoamState(f); };

  const say = (text: string, ms = 2600): void => {
    const key = ++seq.current;
    setLine({ key, text });
    later(ms, () => setLine(l => (l && l.key === key ? null : l)));
  };
  const float = (icon: IconName, text: string): void => {
    const key = ++seq.current;
    setGains(g => [...g.slice(-3), { key, icon, text }]);
    later(1700, () => setGains(g => g.filter(q => q.key !== key)));
  };
  /** What a care gave: Cariño floats up at once; a new level waits for the moment to end. */
  const after = (r: PetCareResult, ms: number): void => {
    if (r.bondGain > 0) float('heart', `+${r.bondGain}`);
    const up = r.levelUp;
    if (up) later(ms, () => {
      cardAt.current = performance.now();
      setLevelUp(up);
      cue({ op: 'cheer' });
      app.audio.sfx('levelUp');
      if (!reduced) confetti({ count: 80 });
    });
  };
  const free = (): boolean => !busyRef.current && foamRef.current === null && !hatching;
  const no = (text: string): void => { say(text, 3200); uiSound('error'); };

  // ── Comer ──
  const feed = (item: ItemId | null): void => {
    setTray(null);
    if (!free()) return;
    if (!info.can.feed) { no(errorText('not_hungry')); return; }
    const r = app.ok(app.actions.petFeed(item));
    if (!r) return;
    const ms = r.love ? T.eatLove : T.eat;
    setBusy('eat');
    cue({ op: 'eat', ...(item ? { item } : {}), ...(r.love ? { love: true } : {}) });
    app.audio.sfx('fruitDrop');
    for (const at of [760, 1180, 1600]) later(at, () => app.audio.sfx('collect', { pitch: 0.8, gain: 0.35 }));
    later(1750, () => { say(r.love ? SAYS.love : SAYS.yum); if (r.love) app.audio.sfx('heart'); });
    after(r, ms);
    later(ms, () => setBusy(null));
  };
  const openFood = (): void => {
    if (!free()) return;
    if (!info.can.feed) { no(errorText('not_hungry')); return; }
    // nothing in the Mochila it can eat: Croquetas, without asking
    if (!info.foods.length) { feed(null); return; }
    setTray('food');
  };

  // ── Bañar: into the tub, foam by rubbing, then the rinse (the bath counts when the rinse starts) ──
  const startBath = (): void => {
    if (!free()) return;
    if (!info.can.bathe) { no(errorText('clean')); return; }
    setTray(null);
    setFoam(0);
    cue({ op: 'bath' });
    app.audio.sfx('water');
    later(700, () => app.audio.sfx('splash', { gain: 0.6 }));
    say(SAYS.bathIn);
  };
  const scrub = (): void => {
    const f = foamRef.current;
    if (f === null || busyRef.current) return;
    // counted in whole rubs: seven sevenths added one by one never quite reach 1
    const next = Math.min(SCRUBS, Math.round(f * SCRUBS) + 1) / SCRUBS;
    setFoam(next);
    cue({ op: 'scrub', foam: next });
    app.audio.sfx('water', { pitch: 1.5 + next * 0.5, gain: 0.3 });
    if (next >= 1 && f < 1) { say(SAYS.scrub); uiSound('success'); }
  };
  const rinse = (): void => {
    if (foamRef.current === null || busyRef.current) return;
    const r = app.ok(app.actions.petBathe());
    if (!r) { setFoam(null); cue({ op: 'idle' }); return; }
    setBusy('rinse');
    cue({ op: 'rinse' });
    app.audio.sfx('water', { gain: 0.7 });
    later(1450, () => app.audio.sfx('splash'));
    later(2100, () => { app.audio.sfx('chime'); say(SAYS.rinsed); });
    after(r, T.rinse);
    later(T.rinse, () => { setFoam(null); setBusy(null); });
  };
  const leaveBath = (): void => {
    if (busyRef.current) return;
    setFoam(null);
    cue({ op: 'idle' });
  };

  // ── Jugar ──
  const play = (): void => {
    if (!free()) return;
    if (!info.can.play) { no(errorText('played')); return; }
    const r = app.ok(app.actions.petPlay());
    if (!r) return;
    setTray(null);
    setBusy('play');
    cue({ op: 'throw' });
    app.audio.sfx('whoosh');
    later(650, () => app.audio.sfx('land', { gain: 0.5 }));
    later(2450, () => { say(SAYS.play); app.audio.sfx('heart', { gain: 0.6 }); });
    after(r, T.play);
    later(T.play, () => setBusy(null));
  };

  // ── a caress: touching the pet ──
  const pat = (): void => {
    if (!free() || tray) return;
    const t = performance.now();
    if (t - lastPat.current < 420) return;
    lastPat.current = t;
    const res = app.actions.petPat();
    cue({ op: 'pat' });
    app.audio.sfx('heart', { gain: 0.45, pitch: 1 + (pats.current % 4) * 0.06 });
    if (pats.current++ % 3 === 0) say(SAYS.pat[Math.floor(pats.current / 3) % SAYS.pat.length], 1800);
    if (res.ok) after(res.value, 500);
  };
  usePetTouch(() => { if (foamRef.current !== null) scrub(); else pat(); });

  // ── tricks, accessories, the daily gift ──
  const trick = (t: PetTrick): void => {
    if (!free()) return;
    setTray(null);
    setBusy('trick');
    cue({ op: 'trick', name: t });
    app.audio.sfx('chime');
    say(SAYS.trick);
    later(t === 'dance' ? T.dance : T.spin, () => setBusy(null));
  };
  const wear = (slot: OutfitSlot, item: ItemId): void => {
    const on = info.outfit[slot] === item;
    if (!app.ok(app.actions.petDress(slot, on ? null : item))) return;
    app.audio.sfx('equip');
    if (!on && free()) { cue({ op: 'cheer' }); say(SAYS.dress); }
  };
  const takeGift = (): void => {
    if (!free()) return;
    const r = app.ok(app.actions.petGift());
    if (!r) return;
    cardAt.current = performance.now();
    setGift(r.reward);
    cue({ op: 'cheer' });
    app.audio.sfx('gift');
    say(SAYS.gift);
  };

  const pieces = useSave((s, env) => (pid ? wardrobeOf(s, env, pid).filter(w => PET_SLOTS.includes(w.slot)) : []), [pid]);
  const nPieces = pieces.reduce((n, w) => n + w.pieces.length, 0);
  const showName = !hatching && !levelUp && (naming || (!info.name && !skipName));
  const inBath = foam !== null;
  const ambient = inBath ? ((foam ?? 0) >= 1 ? SAYS.scrub : SAYS.bathing)
    : info.asks ? ASKS[info.asks] : info.mood === 'happy' ? IDLE_HAPPY[idle % IDLE_HAPPY.length] : IDLE_OK[idle % IDLE_OK.length];
  const text = hatching ? '¡Está naciendo!' : line?.text ?? ambient;
  const bond = info.bond;

  return (
    <div class={cx('s-pet is-care', inBath && 'is-bath', busy && 'is-busy', hatching && 'is-hatching', reduced && 'is-reduced')} data-state={hatching ? 'hatch' : inBath ? 'bath' : 'care'} data-busy={busy ?? undefined} data-asks={info.asks ?? undefined}>
      <div class="s-pet__top" data-toast-under={sides ? undefined : ''}>
        <div class="s-pet__bar">
          <IconButton icon="back" label="Salir" hud onClick={onLeave} class="s-pet__exit" />
          {!hatching && (
            <button type="button" class={cx('s-pet__name k-hud', name.length > 9 && 'is-long')} onClick={() => { uiSound('open'); setNaming(true); }} aria-label={`${name}, ${def.name}. Cambiar nombre`}>
              <span class="s-pet__name-text">{name}</span>
              <span class="s-pet__name-edit" aria-hidden="true"><Icon name="edit" size={20} /></span>
            </button>
          )}
          {!hatching && (
            <div class="s-pet__bond k-hud" role="img" aria-label={`Cariño nivel ${bond.level}${bond.max ? '' : `: ${bond.into} de ${bond.span}`}`} data-level={bond.level}>
              <span class="s-pet__bond-heart"><Icon name="heart" size={34} /><b>{bond.level}</b></span>
              <span class="s-pet__bond-col">
                <span class="s-pet__bond-label">Cariño</span>
                <span class="s-pet__bond-track"><span class="s-pet__bond-fill" style={{ width: `${bond.max ? 100 : Math.round((bond.into / Math.max(1, bond.span)) * 100)}%` }} /></span>
              </span>
            </div>
          )}
        </div>
        {!hatching && (
          <div class="s-pet__meters">
            {PET_NEEDS.map(n => <Meter key={n} need={n} value={info.needs[n]} asks={info.asks === n} />)}
          </div>
        )}
      </div>

      <div class="s-pet__floats" aria-hidden="true">
        {gains.map(g => <span key={g.key} class="s-pet__float"><Icon name={g.icon} size={26} />{g.text}</span>)}
      </div>

      <div class="s-pet__bottom">
        <p class={cx('s-pet__say', info.asks && !line && !hatching && !inBath && 'is-ask')} aria-live="polite" key={text}>{text}</p>

        {!hatching && !inBath && !tray && (
          <>
            <div class="s-pet__acts">
              <Act icon="dish" tone="peach" label="Comer" dot={info.asks === 'food'} disabled={!!busy} onClick={openFood} />
              <Act icon="shower" tone="sky" label="Bañar" dot={info.asks === 'clean'} disabled={!!busy} onClick={startBath} />
              <Act icon="ball" tone="lilac" label="Jugar" dot={info.asks === 'fun'} disabled={!!busy} onClick={play} />
              <Act icon="hat" tone="berry" label="Vestir" disabled={!!busy} onClick={() => { if (free()) { uiSound('open'); setTray('dress'); } }} />
            </div>
            {(info.tricks.length > 0 || info.gift !== 'locked') && (
              <div class="s-pet__extras">
                {info.tricks.map(t => (
                  <button key={t} type="button" class="s-pet__chip k-hud tone-honey" disabled={!!busy} onClick={() => trick(t)} data-trick={t}>
                    <Icon name="sparkle" size={24} />{PET_TRICK_NAME[t]}
                  </button>
                ))}
                {info.gift !== 'locked' && (
                  <button type="button" class={cx('s-pet__chip k-hud tone-berry', info.gift === 'ready' && 'is-ready')} disabled={!!busy || info.gift !== 'ready'} onClick={takeGift} data-gift={info.gift}>
                    <Icon name="gift" size={24} />{info.gift === 'ready' ? 'Regalo' : 'Regalo: mañana'}
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {!hatching && inBath && (
          <div class="s-pet__bath k-hud">
            <div class="s-pet__foam" role="img" aria-label={`Espuma: ${Math.round((foam ?? 0) * 100)} por ciento`}>
              <span class="s-pet__foam-fill" style={{ width: `${Math.round((foam ?? 0) * 100)}%` }} />
              <span class="s-pet__foam-text">{(foam ?? 0) >= 1 ? '¡Pura espuma!' : `Frota a ${name} con el dedo`}</span>
            </div>
            <div class="s-pet__bath-row">
              {(foam ?? 0) >= 1
                ? <Button variant="primary" size="lg" icon="rain" disabled={busy === 'rinse'} onClick={rinse} class="s-pet__main s-pet__rinse">¡Enjuagar!</Button>
                : <Button variant="primary" size="lg" icon="hand" onClick={scrub} class="s-pet__main s-pet__scrub">Tallar</Button>}
              {!busy && (foam ?? 0) < 1 && <Button variant="secondary" icon="back" onClick={leaveBath} class="s-pet__leave-bath">Salir</Button>}
            </div>
          </div>
        )}

        {!hatching && tray === 'food' && (
          <div class="s-pet__tray k-hud" role="dialog" aria-label={`¿Qué le das de comer a ${name}?`}>
            <div class="s-pet__tray-head">
              <b>¿Qué le das?</b>
              <span class="s-pet__tray-hint"><Icon name="heart" size={20} />Le encanta {def.loves}</span>
              <IconButton icon="close" label="Cerrar" size="sm" onClick={() => setTray(null)} class="s-pet__tray-close" />
            </div>
            <div class="s-pet__tiles">
              <button type="button" class="s-pet__tile" onClick={() => feed(null)} data-food="croquetas">
                <span class="s-pet__tile-pic"><Icon name="dish" size={46} /></span>
                <span class="s-pet__tile-name">Croquetas</span>
              </button>
              {info.foods.map(f => <FoodTile key={f.item} item={f.item} count={f.count} love={f.love} onClick={() => feed(f.item)} />)}
            </div>
          </div>
        )}

        {!hatching && tray === 'dress' && (
          <div class="s-pet__tray k-hud" role="dialog" aria-label={`Accesorios de ${name}`}>
            <div class="s-pet__tray-head">
              <b>Accesorios</b>
              <span class="s-pet__tray-hint">Toca para poner o quitar</span>
              <IconButton icon="check" label="Listo" size="sm" tone="leaf" onClick={() => setTray(null)} class="s-pet__tray-close" />
            </div>
            {nPieces > 0 ? (
              <div class="s-pet__tiles">
                {pieces.map(w => w.pieces.map(p => (
                  <PieceTile key={p.item} item={p.item} draw={me ? drawId(me, p.item) : p.item} name={p.name} slot={SLOT_NAME[w.slot] ?? ''} on={info.outfit[w.slot] === p.item} onClick={() => wear(w.slot, p.item)} />
                )))}
              </div>
            ) : (
              <p class="s-pet__empty">Todavía no tienes sombreros, lentes ni collares. ¡Búscalos en la Boutique y en las cajas de regalo!</p>
            )}
          </div>
        )}
      </div>

      <NameSheet
        open={showName}
        first={!info.name}
        species={info.species!}
        current={info.name}
        onClose={() => { setNaming(false); setSkipName(true); }}
        onSave={n => {
          if (!app.ok(app.actions.petName(n))) return;
          setNaming(false);
          app.audio.sfx('success');
          cue({ op: 'cheer' });
        }}
      />
      <LevelCard up={levelUp} name={name} onClose={() => { if (performance.now() - cardAt.current > CARD_GUARD_MS) setLevelUp(null); }} />
      <GiftCard reward={gift} name={name} onClose={() => { if (performance.now() - cardAt.current > CARD_GUARD_MS) setGift(null); }} />
    </div>
  );
}

function Meter({ need, value, asks }: { need: PetNeed; value: number; asks: boolean }) {
  const lookOf = NEED_LOOK[need];
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div class={cx('s-pet__meter k-hud', `tone-${lookOf.tone}`, asks && 'is-low')} role="img" aria-label={`${PET_NEED_NAME[need]}: ${v} de 100`} data-need={need} data-value={v}>
      <span class="s-pet__meter-ic"><Icon name={lookOf.icon} size={30} /></span>
      <span class="s-pet__meter-col">
        <span class="s-pet__meter-name">{PET_NEED_NAME[need]}</span>
        <span class="s-pet__meter-track"><span class="s-pet__meter-fill" style={{ width: `${v}%` }} /></span>
      </span>
    </div>
  );
}

function Act({ icon, tone, label, dot, disabled, onClick }: { icon: IconName; tone: string; label: string; dot?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" class={cx('s-pet__act', `tone-${tone}`)} disabled={disabled} onClick={onClick} data-act={label}>
      <span class="s-pet__act-tile">
        <Icon name={icon} size={44} />
        {dot && <span class="s-pet__act-dot" aria-hidden="true" />}
      </span>
      <span class="s-pet__act-label">{label}</span>
    </button>
  );
}

function FoodTile({ item, count, love, onClick }: { item: ItemId; count: number; love: boolean; onClick: () => void }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'item', item, size: 128 });
  const name = app.game.data.items[item]?.name ?? '';
  return (
    <button type="button" class={cx('s-pet__tile', love && 'is-love')} onClick={onClick} aria-label={`${name}${love ? ', le encanta' : ''}, tienes ${count}`} data-food={item}>
      <span class="s-pet__tile-pic">
        {thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="apple" size={40} />}
        {love && <span class="s-pet__tile-love" aria-hidden="true"><Icon name="heart" size={22} /></span>}
        <span class="s-pet__tile-count" aria-hidden="true">{count}</span>
      </span>
      <span class="s-pet__tile-name">{name}</span>
    </button>
  );
}

function PieceTile({ item, draw, name, slot, on, onClick }: { item: ItemId; draw: ItemId; name: string; slot: string; on: boolean; onClick: () => void }) {
  const thumb = useThumb({ kind: 'item', item: draw, size: 128 });
  return (
    <button type="button" class={cx('s-pet__tile', on && 'is-on')} aria-pressed={on} onClick={onClick} aria-label={`${name} (${slot})`} data-piece={item}>
      <span class="s-pet__tile-pic">
        {thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="hat" size={40} />}
        {on && <span class="s-pet__tile-on" aria-hidden="true"><Icon name="check" size={20} mono /></span>}
      </span>
      <span class="s-pet__tile-name">{name}</span>
    </button>
  );
}

// ───────────────────────────── cards over the scene ─────────────────────────────

function NameSheet({ open, first, species, current, onClose, onSave }: { open: boolean; first: boolean; species: PetSpeciesId; current: string; onClose: () => void; onSave: (name: string) => void }) {
  const def = PETS[species];
  const [value, setValue] = useState(current);
  useEffect(() => { if (open) setValue(current); }, [open]);
  const clean = value.trim();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={first ? `¡Nació ${def.a}!` : 'Cambiar nombre'}
      icon="heart"
      iconTone="berry"
      size="sm"
      footer={<Button variant="primary" size="lg" icon="check" block disabled={!clean} onClick={() => onSave(clean)} class="s-pet__name-ok">¡Listo!</Button>}
    >
      <div class="s-pet__naming">
        <TextField label={first ? '¿Cómo se va a llamar?' : 'Nombre'} value={value} onInput={setValue} maxLength={12} placeholder="Escribe un nombre" onEnter={() => { if (clean) onSave(clean); }} />
        <div class="s-pet__names" role="group" aria-label="Ideas de nombres">
          {def.names.map(n => (
            <button key={n} type="button" class={cx('s-pet__idea', value === n && 'is-on')} onClick={() => { uiSound('tap'); setValue(n); }}>{n}</button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

function LevelCard({ up, name, onClose }: { up: PetLevelUp | null; name: string; onClose: () => void }) {
  // the card keeps its last content while it slides out
  const last = useRef(up);
  if (up) last.current = up;
  const u = up ?? last.current;
  const boxes = u?.reward.boxes ?? [];
  return (
    <Sheet
      open={!!up}
      onClose={onClose}
      title={u ? `¡Cariño nivel ${u.level}!` : ''}
      icon="heart"
      iconTone="berry"
      size="sm"
      footer={<Button variant="primary" size="lg" icon="heart" block onClick={onClose} class="s-pet__level-ok">¡Qué bien!</Button>}
    >
      {u && (
        <ul class="s-pet__perks" data-level={u.level}>
          <li><span class="s-pet__perk-ic tone-leaf"><Icon name="up" size={26} /></span><span>{name} creció un poquito.</span></li>
          {u.tricks.map(t => <li key={t}><span class="s-pet__perk-ic tone-honey"><Icon name="sparkle" size={26} /></span><span>Aprendió un truco: <b>{PET_TRICK_NAME[t]}</b>.</span></li>)}
          {u.giftOpened && <li><span class="s-pet__perk-ic tone-berry"><Icon name="gift" size={26} /></span><span>Ahora te trae un regalo cada día.</span></li>}
          {boxes.map((b, i) => <li key={i}><span class="s-pet__perk-ic tone-peach"><Icon name={BOX_ICON[b] ?? 'gift'} size={28} /></span><span>Ganaste una <b>{BOX_NAME[b] ?? 'Caja'}</b>: está en tu Mochila.</span></li>)}
        </ul>
      )}
    </Sheet>
  );
}

function GiftCard({ reward, name, onClose }: { reward: Reward | null; name: string; onClose: () => void }) {
  const last = useRef(reward);
  if (reward) last.current = reward;
  const r = reward ?? last.current;
  return (
    <Sheet
      open={!!reward}
      onClose={onClose}
      title={`¡Un regalo de ${name}!`}
      icon="gift"
      iconTone="berry"
      size="sm"
      footer={<Button variant="primary" size="lg" icon="check" block onClick={onClose} class="s-pet__gift-ok">¡Gracias!</Button>}
    >
      {r && (
        <div class="s-pet__gift" data-pearls={r.pearls ?? 0}>
          {!!r.pearls && <span class="s-pet__gift-row"><Icon name="pearl" size={44} /><b>+{r.pearls}</b> Perlas</span>}
          {(r.items ?? []).map(g => <GiftItem key={g.item} item={g.item} />)}
          <p class="s-pet__gift-text">Lo encontró para ti. ¡Mañana te trae otro!</p>
        </div>
      )}
    </Sheet>
  );
}

function GiftItem({ item }: { item: ItemId }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'item', item, size: 128 });
  return (
    <span class="s-pet__gift-row" data-item={item}>
      {thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="gift" size={44} />}
      <b>{app.game.data.items[item]?.name ?? ''}</b>
    </span>
  );
}

defineScreen({
  id: 'pet',
  layout: 'bare',
  world: 'pet',
  ownsRewards: true,
  // the area the controls cover (Pet.css). Upright: the bar and the meters on top, the line and the
  // buttons below. A phone sideways: a column on each side. A tablet, either way: like upright.
  // A tray or the tricks row may reach a little higher than `bottom`: they cover grass, never the pet.
  // A wide tablet has the bar and the meters in one row.
  insets: (w, h) => (sideways(w, h) && short(h) ? { left: 232, right: 250 } : w >= 1000 ? { top: 84, bottom: 210 } : { top: 134, bottom: 196 }),
  component: PetScreen,
});

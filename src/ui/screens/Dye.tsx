/**
 * Taller de color (`dye`, bare, world creator): paint one of your own pieces of clothing.
 * The player wears it in the 3D studio, turning gently (drag to turn it yourself), and changes with
 * every tap. The craft table docks at the bottom (phone) or on the right: the parts of the piece by
 * name, a tray of paint pots and one button with the price. Trying is free; so is going back to the
 * original colours. The speaker says the colour in English.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { cleanDye, drawnOutfit, dyeCost, dyedColors, dyeOf, dyeParts, packDye, paintedId, unpackDye } from '../../core/dye';
import type { OutfitSlot } from '../../core/types';
import { DYES } from '../../data/dyes';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile } from '../app/context';
import { Button, Chip, IconButton, Panel, cx, formatNumber, prefersReducedMotion, uiSound } from '../kit';
import { Brush, Drop, Pot, Splat } from './boutique/pots';
import { partNames, shortText } from './boutique/words';
import { useOnce } from './shop/parts';
import './Dye.css';

/** Panel size, shared by the CSS (custom properties) and the 3D framing (insets). */
const portrait = (w: number, h: number): boolean => w < h * 0.9;
const panelH = (h: number): number => Math.round(Math.min(h * 0.57, 520));
const panelW = (w: number, h: number): number => Math.round(h < 520 ? Math.min(500, w * 0.58) : Math.min(520, Math.max(400, w * 0.44)));

/** Pixels of dragging for a turn of one radian (engine `turn`). */
const PX = 1 / 0.011;
/** Which side a piece is seen from. */
const BACK: Partial<Record<OutfitSlot, number>> = { back: Math.PI };

/** How close the piece is seen: height and size of the view, in metres (the character is about one metre tall). */
const NEAR: Partial<Record<OutfitSlot, { y: number; tall: number }>> = {
  head: { y: 0.78, tall: 1.25 }, face: { y: 0.68, tall: 1 }, neck: { y: 0.5, tall: 1.15 }, body: { y: 0.45, tall: 1.2 }, feet: { y: 0.42, tall: 1.28 }, ride: { y: 0.4, tall: 1.36 },
};
const NEAR_ALL = { y: 0.54, tall: 1.5 };
/** While it jumps for joy: room for the ears and the stars. */
const NEAR_JUMP = { y: 0.68, tall: 1.95 };

/** Turns the character: a slow sway around the side where the piece is seen, until someone drags it. */
function TurnStage({ slot }: { slot: OutfitSlot }) {
  const app = useApp();
  const last = useRef<number | null>(null);
  const held = useRef(false);
  useEffect(() => {
    const mid = BACK[slot] ?? 0, still = prefersReducedMotion();
    let id = 0, t0 = 0, now = 0;
    const step = (t: number): void => {
      if (!t0) t0 = t;
      if (!held.current) {
        const s = (t - t0) / 1000, want = mid * Math.min(1, s / 0.9) + (still ? 0.35 * Math.min(1, s) : 0.85 * Math.sin(Math.max(0, s - (mid ? 0.9 : 0)) * 0.75));
        app.world.turn((want - now) * PX);
        now = want;
        id = requestAnimationFrame(step);
      }
    };
    // (the studio opens with this screen: it faces the front before the first turn)
    const wait = setTimeout(() => { id = requestAnimationFrame(step); }, 120);
    return () => { clearTimeout(wait); cancelAnimationFrame(id); };
  }, [slot]);
  return (
    <div class="dy-stage"
      onPointerDown={e => { last.current = e.clientX; held.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
      onPointerMove={e => {
        if (last.current === null) return;
        const dx = e.clientX - last.current;
        last.current = e.clientX;
        if (dx) app.world.turn(dx);
      }}
      onPointerUp={() => { last.current = null; }}
      onPointerCancel={() => { last.current = null; }}
    />
  );
}

function DyeScreen({ props, close }: ScreenComponentProps<'dye'>) {
  const app = useApp();
  const profile = useProfile();
  const def = app.game.data.items[props.item];
  const n = dyeParts(def), base = def?.outfit?.colors ?? [];
  const saved = useMemo(() => unpackDye(profile ? dyeOf(profile, props.item) : 0, n), [profile?.stats, props.item, n]);
  const [parts, setParts] = useState<number[]>(saved);
  const [part, setPart] = useState(0);
  const [tap, setTap] = useState(0); // the drop bounces again with every tap
  const [splash, setSplash] = useState<{ key: number; hex: string[] } | null>(null);
  const [joy, setJoy] = useState(0); // it jumps: the camera steps back until it lands
  const once = useOnce();
  const names = useMemo(() => (def ? partNames(def) : []), [def]);
  const slot = def?.outfit?.slot;
  const usable = !!profile && !!slot && n > 0;

  // the studio shows every change at once
  const id = paintedId(props.item, packDye(parts));
  const look = usable ? JSON.stringify([profile!.avatar, profile!.outfit, id]) : '';
  useEffect(() => {
    if (usable) app.world.setPreview(profile!.avatar, { ...drawnOutfit(profile!, profile!.outfit), ride: undefined, [slot!]: id }, joy ? NEAR_JUMP : NEAR[slot!] ?? NEAR_ALL);
  }, [look, !!joy]);
  useEffect(() => { if (!usable) close(); }, [usable]);
  useEffect(() => {
    if (!splash) return;
    const t = setTimeout(() => setSplash(null), 1500);
    return () => clearTimeout(t);
  }, [splash]);
  useEffect(() => {
    if (!joy) return;
    const t = setTimeout(() => setJoy(0), 2600);
    return () => clearTimeout(t);
  }, [joy]);
  if (!usable || !def || !profile) return null;

  const colors = dyedColors(base, packDye(parts), DYES);
  const to = cleanDye(def, parts, DYES, saved) ?? saved;
  const changed = to.some((c, i) => c !== saved[i]);
  const cost = dyeCost(saved, to), short = Math.max(0, cost - profile.wallet.pearls);
  const worn = profile.outfit[slot!] === props.item;
  const plain = parts.every(c => !c);
  const now = DYES.find(d => d.n === parts[part]);
  const shownName = now?.name ?? 'Su color original';

  const choose = (c: number): void => {
    uiSound('tap');
    app.audio.sfx('bubble');
    setTap(t => t + 1);
    setParts(p => p.map((v, i) => (i === part ? (v === c ? 0 : c) : v)));
  };
  const original = (): void => { setParts(parts.map(() => 0)); app.audio.sfx('water'); };
  const paint = once((): void => {
    const r = app.ok(app.actions.dye(props.item, to));
    if (!r) return;
    setParts(r.parts);
    app.audio.sfx('splash');
    app.audio.sfx('success');
    app.world.celebrate('sparkle');
    setJoy(Date.now());
    if (r.parts.some(Boolean)) setSplash({ key: Date.now(), hex: [...new Set(r.parts.flatMap((c, i) => (c ? [colors[i]!] : [])))] });
  });
  const wear = once((): void => {
    if (!app.ok(app.actions.equip(props.item))) return;
    app.audio.sfx('equip');
    app.world.celebrate('sparkle');
    setJoy(Date.now());
  });

  return (
    <div class="dy">
      <TurnStage slot={slot!} />
      {splash && (
        <div class="dy-splash" key={splash.key} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6].map(i => <Splat key={i} hex={splash.hex[i % splash.hex.length]!} class={`dy-splash__s dy-splash__s--${i}`} />)}
        </div>
      )}

      {!plain && !splash && <Button icon="undo" variant="secondary" size="sm" hud class="dy-undo" sound={false} onClick={original} data-original="" aria-label="Volver al original"><span><span class="dy-undo__more">Volver al </span>original</span></Button>}

      {splash && <span class="dy-yay" key={`y${splash.key}`} role="status">¡Quedó increíble!</span>}
      {!splash && <div class="dy-word">
        <span class="dy-word__drop" key={tap}><Drop hex={colors[part]!} /></span>
        <span class="dy-word__text" aria-live="polite"><b>{shownName}</b>{now && <small lang="en">{now.en}</small>}</span>
        {now && <IconButton icon="speaker" label={`Escuchar “${now.en}” en inglés`} tone="sky" size="md" onClick={() => app.say(now.en, 'en')} />}
      </div>}

      <div class="dy-dock">
        <Panel title={def.name} icon="paint" iconTone="berry" onClose={close} enter={false} class={cx('dy-panel', def.name.length > 16 && 'is-long')}
          headerExtra={<Chip icon="pearl" value={profile.wallet.pearls} label="Perlas" size="sm" fxTarget="pearl" />}
          footer={
            changed ? (
                <Button variant="good" size="lg" block icon={short ? 'pearl' : 'paint'} onClick={paint} disabled={short > 0} data-dye={cost}>
                  {short ? shortText(short) : cost ? `Pintar por ${formatNumber(cost)} perlas` : 'Dejar así, ¡gratis!'}
                </Button>
              ) : !worn ? (
                <Button tone="berry" size="lg" block icon={slot === 'ride' ? 'ride' : 'shirt'} onClick={wear}>{slot === 'ride' ? 'Usarlo' : 'Ponérmelo'}</Button>
              ) : (
                <Button variant="secondary" size="lg" block icon="check" onClick={close}>¡Me gusta así!</Button>
              )
          }>
          <div class={cx('dy-parts', n > 2 && 'is-many', n > 3 && 'is-four')} role="tablist" aria-label="Partes">
            {names.map((name, i) => (
              <button type="button" role="tab" key={i} aria-selected={part === i} class={cx('dy-part', part === i && 'is-on')} onClick={() => { uiSound('tap'); setPart(i); }} data-part={i}>
                <span class="dy-part__pic"><Brush hex={colors[i]!} class="dy-part__brush" /></span>
                <span class="dy-part__name">{name}</span>
              </button>
            ))}
          </div>
          <div class="dy-tray" role="group" aria-label={`Colores para ${names[part]}`}>
            {DYES.map(d => {
              const on = parts[part] === d.n;
              return (
                <button type="button" key={d.n} class={cx('dy-pot', on && 'is-on')} aria-pressed={on} aria-label={d.name} onClick={() => choose(d.n)} data-dye-pot={d.n}>
                  <Pot hex={d.hex} />
                  {on && <span class="dy-pot__drop" key={tap}><Drop hex={d.hex} /></span>}
                </button>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}

defineScreen({
  id: 'dye',
  layout: 'bare',
  world: 'creator',
  insets: (w, h) => (portrait(w, h) ? { bottom: panelH(h) + 62, top: 36 } : { right: panelW(w, h) + 24, top: 12, bottom: 56 }),
  component: DyeScreen,
});

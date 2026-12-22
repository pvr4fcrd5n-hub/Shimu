/**
 * Caja (`box`, modal): opening a gift box is a small show.
 *   ready    the box bounces and sleeps; "¡Tócala 3 veces!" with three dots
 *   tap 1–2  it wiggles harder, opens its eyes, the lid lifts and light leaks out
 *   tap 3    `openBox`: the lid flies off, rays turn behind it
 *   reveal   the pieces fly out one by one with their rarity (Raro and Legendario get confetti),
 *            then the pearls pop and fly into the Perlas chip in the header
 *   done     "Ponérmelo" on each piece (`equip`), "Abrir otra" while boxes remain, "¡Listo!"
 * Tapping during the reveal shows everything at once. No boxes → a kind empty state.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { boxList } from '../../core/selectors';
import { drawnOutfit } from '../../core/dye';
import type { BoxInstance, BoxLoot, Rarity } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Chip, EmptyState, Icon, Panel, confetti, cx, prefersReducedMotion, rewardBurst, uiSound } from '../kit';
import { BoxArt } from './box/BoxArt';
import { RarityTag, TIER_INFO, ThingTile } from './bag/things';
import './Box.css';

type Phase = 'ready' | 'burst' | 'reveal' | 'done';
const TAPS = 3;

function pickBox(boxes: BoxInstance[], wanted?: string): BoxInstance | null {
  return boxes.find(b => b.id === wanted) ?? boxes[0] ?? null;
}

function BoxScreen({ props, close }: ScreenComponentProps<'box'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const boxes = useSave(s => (pid ? boxList(s, pid).boxes : []), [pid]);
  const pearls = profile?.wallet.pearls ?? 0;

  const [box, setBox] = useState<BoxInstance | null>(() => pickBox(boxes, props.boxId));
  const [taps, setTaps] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const [loot, setLoot] = useState<BoxLoot | null>(null);
  const [shown, setShown] = useState(0); // pieces revealed so far
  const [pearlsOut, setPearlsOut] = useState(false);
  const [worn, setWorn] = useState<Record<string, boolean>>({});
  const [wallet, setWallet] = useState(pearls); // what the chip shows (lags until the pearls land)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // the player's own animal, shown once the box is open so "Ponérmelo" can be seen working
  const meThumb = useThumb(profile && phase === 'done' ? { kind: 'avatar', avatar: profile.avatar, outfit: drawnOutfit(profile, profile.outfit), pose: 'full', size: 224 } : null);
  const lastMe = useRef<string | undefined>(undefined);
  if (meThumb) lastMe.current = meThumb;
  const pearlRow = useRef<HTMLDivElement>(null);
  const opening = useRef(false); // a fast double tap must not open (or pay) twice
  const flown = useRef(false);
  const reduced = prefersReducedMotion();

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { if (phase === 'ready') setWallet(pearls); }, [pearls, phase]);
  const later = (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, reduced ? Math.min(ms, 60) : ms)); };

  const tier = box ? TIER_INFO[box.tier] : null;
  const pieces = loot?.items ?? [];
  const left = boxes.filter(b => b.id !== box?.id).length;

  const flyPearls = (): void => {
    if (!loot || flown.current) return;
    flown.current = true;
    setPearlsOut(true);
    later(60, () => pearlRow.current?.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }));
    app.audio.sfx('pearl');
    later(250, () => {
      rewardBurst({
        from: pearlRow.current ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 },
        to: 'pearl', icon: 'pearl', amount: loot.pearls,
        onArrive: () => setWallet(w => w + loot.pearls),
      });
      setPhase('done');
    });
  };

  // reveal the pieces one by one, then the pearls
  useEffect(() => {
    if (phase !== 'reveal' || !loot) return;
    if (shown >= pieces.length) { later(pieces.length ? 450 : 150, flyPearls); return; }
    later(shown === 0 ? 150 : 850, () => {
      const def = app.game.data.items[pieces[shown].item];
      const r = (def?.rarity ?? 1) as Rarity;
      if (r >= 3) { app.audio.sfx('rare'); confetti({ count: r === 4 ? 120 : 60 }); }
      else app.audio.sfx('collect', { pitch: 1 + shown * 0.12 });
      setShown(n => n + 1);
      later(80, () => pearlRow.current?.parentElement?.querySelector('.s-box__piece:last-child')?.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }));
    });
  }, [phase, shown, loot]);

  const tap = (): void => {
    if (!box) return;
    if (phase === 'reveal') { // impatient: show everything now
      timers.current.forEach(clearTimeout);
      timers.current = [];
      setShown(pieces.length);
      flyPearls();
      return;
    }
    if (phase !== 'ready' || opening.current) return;
    const n = taps + 1;
    if (n < TAPS) {
      app.audio.sfx('boxShake', { pitch: 1 + n * 0.18 });
      setTaps(n);
      return;
    }
    opening.current = true;
    const result = app.ok(app.actions.openBox(box.id));
    if (!result) { opening.current = false; setTaps(0); return; }
    setTaps(TAPS);
    setLoot(result);
    setPhase('burst');
    app.audio.sfx('boxOpen');
    if (box.tier === 'big') confetti({ count: 70 });
    later(900, () => setPhase('reveal'));
  };

  const wear = (item: string): void => {
    if (!app.ok(app.actions.equip(item))) return;
    app.audio.sfx('equip');
    setWorn(w => ({ ...w, [item]: true }));
  };

  const another = (): void => {
    const next = pickBox(boxes.filter(b => b.id !== box?.id));
    if (!next) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    uiSound('open');
    setBox(next);
    setTaps(0);
    setLoot(null);
    setShown(0);
    setPearlsOut(false);
    opening.current = false;
    flown.current = false;
    setWorn({});
    setPhase('ready');
  };

  if (!box || !tier) {
    return (
      <Panel title="Cajas" icon="gift" iconTone="berry" onClose={close} class="s-box s-box--none">
        <EmptyState icon="boxSmall" title="No tienes cajas por abrir"
          text="Ganas cajas al completar tu día, al subir de nivel y con tu racha."
          action={<Button variant="secondary" onClick={close} icon="back">Volver</Button>} />
      </Panel>
    );
  }

  const opened = phase !== 'ready';
  const prompt = phase === 'ready'
    ? taps === 0 ? '¡Tócala 3 veces para abrirla!' : taps === 1 ? '¡Otra vez!' : '¡Una más!'
    : null;

  return (
    <Panel
      title={phase === 'ready' ? `¡Una ${tier.name}!` : tier.name}
      icon={tier.icon}
      iconTone={tier.tone}
      onClose={close}
      class={cx('s-box', `s-box--${box.tier}`, `bx-${box.tier}`, `is-${phase}`)}
      headerExtra={<Chip icon="pearl" value={wallet} label="Perlas" fxTarget="pearl" size="sm" />}
      footer={phase === 'done' ? (
        <div class="s-box__foot">
          {left > 0 && <Button variant="secondary" icon="gift" onClick={another} class="s-box__more" aria-label={`Abrir otra caja. Te quedan ${left}`}>Otra caja <span class="s-box__left">{left}</span></Button>}
          <Button variant="good" icon="check" onClick={close} class="s-box__ok">¡Listo!</Button>
        </div>
      ) : undefined}
    >
      <div class="s-box__show">
        <button type="button" class={cx('s-box__stage', `tap-${taps}`, phase === 'done' && 'is-gone')} onClick={tap} disabled={phase === 'done' || phase === 'burst'}
          aria-label={phase === 'ready' ? `Tocar la ${tier.name} (${taps} de ${TAPS})` : 'Ver todo'}>
          <span class="s-box__rays" aria-hidden="true" />
          <span class="s-box__glow" aria-hidden="true" />
          <span class="s-box__wiggle" key={taps}>
            <BoxArt level={opened ? 3 : taps} />
          </span>
          {taps > 0 && !opened && (
            <span class="s-box__sparks" key={`s${taps}`} aria-hidden="true">
              {Array.from({ length: 7 }, (_, i) => <i key={i} style={{ '--a': `${i * 51 + taps * 20}deg` } as Record<string, string>} />)}
            </span>
          )}
        </button>

        {phase === 'done' && (
          <div class="s-box__hero" aria-live="polite">
            <span class="s-box__hero-glow" aria-hidden="true" />
            <span class="s-box__hero-pic" key={JSON.stringify(profile?.outfit ?? {})}>
              {lastMe.current ? <img src={lastMe.current} alt="" draggable={false} /> : <span class="t-thumb-wait" />}
            </span>
            <span class="u-sparkle s-box__hero-spark" aria-hidden="true" />
          </div>
        )}

        {phase === 'ready' && (
          <div class="s-box__prompt">
            <p class="s-box__say" key={taps}>{prompt}</p>
            <span class="s-box__dots" aria-hidden="true">
              {Array.from({ length: TAPS }, (_, i) => <i key={i} class={cx(i < taps && 'is-on')}><Icon name="star" size={22} mono /></i>)}
            </span>
            <span class="s-box__hint"><Icon name="gift" size={22} />{tier.pieces === 1 ? 'Trae una sorpresa y perlas' : `Trae ${tier.pieces} sorpresas y perlas`}</span>
          </div>
        )}

        {opened && loot && (
          <div class="s-box__loot" onClick={phase === 'reveal' ? tap : undefined}>
            {pieces.length > 0 && (
              <ul class={cx('s-box__pieces', `n-${pieces.length}`)}>
                {pieces.slice(0, shown).map((g, i) => {
                  const def = app.game.data.items[g.item];
                  const r = (def?.rarity ?? 1) as Rarity;
                  return (
                    <li key={g.item} class={cx('s-box__piece', `r-${r}`)} style={{ '--i': i } as Record<string, number>}>
                      <span class="s-box__piece-burst" aria-hidden="true" />
                      <ThingTile item={g.item} size="lg" class="s-box__piece-tile" />
                      <span class="s-box__piece-text">
                        <span class="s-box__piece-name">{def?.name ?? g.item}</span>
                        <RarityTag rarity={r} />
                      </span>
                      {phase === 'done' && (
                        // clothes can be worn right here; a piece for the room waits in Decorar
                        def?.kind !== 'outfit'
                          ? <span class="s-box__worn s-box__home">{def?.furniture?.outdoor || def?.kind === 'fence' || def?.kind === 'ground' ? <><Icon name="flower" size={22} />Para tu jardín</> : <><Icon name="home" size={22} mono />Para tu casita</>}</span>
                          : worn[g.item]
                            ? <span class="s-box__worn"><Icon name="check" size={22} mono />¡Puesto!</span>
                            : <Button size="sm" icon="outfits" onClick={() => wear(g.item)} class="s-box__wear">Ponérmelo</Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {loot.duplicatesConverted.length > 0 && phase === 'done' && (
              <p class="s-box__dupes">
                <Icon name="sparkle" size={30} />
                {pieces.length ? 'Una pieza ya la tenías, ¡así que te tocan más perlas!' : '¡Eso ya lo tenías! Te tocan más perlas.'}
              </p>
            )}
            <div class={cx('s-box__pearls', pearlsOut && 'is-out')} ref={pearlRow} aria-live="polite">
              {pearlsOut && <><Icon name="pearl" size={40} /><span>+{loot.pearls}</span><span class="s-box__pearls-word">{loot.pearls === 1 ? 'perla' : 'perlas'}</span></>}
            </div>
            {phase === 'reveal' && <p class="s-box__skip">Toca para ver todo</p>}
          </div>
        )}
      </div>
    </Panel>
  );
}

defineScreen({ id: 'box', layout: 'modal', ownsRewards: true, component: BoxScreen });

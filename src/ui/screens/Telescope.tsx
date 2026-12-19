/**
 * Gran Telescopio (`telescope`, full): the "Constelación del día" (docs/GAME_DESIGN.md "Gran Telescopio").
 *   play     a night sky through the telescope; today's stars are big numbered buttons. The next one
 *            pulses; a right tap draws a glowing line from the one before and plays a rising note;
 *            a wrong tap only wiggles that star (nothing is lost, no timer)
 *   card     once the chain is complete the extra lines draw, the stars sparkle, and a card slides
 *            up: the kid name, the proper name small, the English name (said once, speaker button),
 *            the fact, the rewards, "Nueva en tu Álbum", and "¡Qué bonita!" closes.
 *            `observeConstellation` runs the moment the last star is joined (paid once, saved at once).
 *   done     today's one already joined: it is shown complete with its card, "Mañana el telescopio te
 *            enseña otra.", "Ver mi Álbum" and the row "Mis constelaciones" (a tile shows that one
 *            complete and says its English name; nothing is paid).
 * If the game day changes while the screen is open, it keeps the constellation it opened with and
 * says gently to open the telescope again (and so does a refused observe, e.g. another tab).
 * The very first time Estela says how it works. `props.preview` (debug) shows a constellation
 * complete and never pays.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { telescope as telescopeOf } from '../../core/selectors';
import type { Reward } from '../../core/types';
import type { ConstellationDef } from '../../data/schema';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Chip, Icon, IconButton, confetti, cx, prefersReducedMotion, rewardBurst, uiSound, type IconName } from '../kit';
import { ConstellationArt, constellationSegments } from './telescope/ConstellationArt';
import { BOX_ICON, BOX_NAME } from './quests/shared';
import './Telescope.css';

/** Rising steps (semitones over the "correct" note) for the stars of a chain. */
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

/** 52 decorative sky stars, the same every time (CSS twinkle). */
const SKY = Array.from({ length: 52 }, (_, i) => {
  const r = (k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  return { x: r(1) * 100, y: r(2) * 92, s: 1.5 + r(3) * 2.6, d: r(4) * 6, t: 2.6 + r(5) * 3.4 };
});

interface Paid { reward: Reward; isNew: boolean }

function TelescopeScreen({ props, close }: ScreenComponentProps<'telescope'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const info = useSave((s, env) => (pid ? telescopeOf(s, env, pid) : null), [pid]);
  const list = app.game.data.constellations ?? [];
  const preview = props.preview ? list.find(c => c.id === props.preview) ?? null : null;
  const reduced = prefersReducedMotion();

  // decided when the screen opens: is there a constellation to join now?
  const [playing] = useState(() => !preview && !!info?.today && !info.today.done);
  const [playId] = useState(() => (playing ? info!.today!.constellation.id : null));
  // the constellation the screen opened with: if the game day changes while it is open, the screen
  // keeps showing that one (the new day's is played by opening the telescope again)
  const [openId] = useState(() => (preview ? null : info?.today?.constellation.id ?? null));
  const [firstTime] = useState(() => !!info?.firstTime);
  const [step, setStep] = useState(0); // stars joined so far
  const [paid, setPaid] = useState<Paid | null>(null);
  const [failed, setFailed] = useState<string | null>(null); // observe said no (the day changed, another tab)
  const [finished, setFinished] = useState(false); // chain complete (play mode)
  const [cardIn, setCardIn] = useState(false);
  const [picked, setPicked] = useState<string | null>(null); // a tile of "Mis constelaciones"
  const [wrong, setWrong] = useState<{ i: number; n: number } | null>(null);
  const [urge, setUrge] = useState(0);
  const paying = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, reduced ? Math.min(ms, 80) : ms)); };

  const playDef = playId ? list.find(c => c.id === playId) ?? null : null;
  const openDef = openId ? list.find(c => c.id === openId) ?? null : null;
  const pickedDef = picked ? list.find(c => c.id === picked) ?? null : null;
  const shown: ConstellationDef | null = preview ?? pickedDef ?? playDef ?? openDef;
  const inPlay = !!playDef && !pickedDef && shown === playDef;
  const complete = !inPlay || finished;
  const lit = inPlay ? step : (shown?.stars.length ?? 0);
  const showCard = !!shown && (!inPlay || cardIn);

  // the field is a square that fits the smaller side of its box
  const wrapRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(0);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const fit = (): void => { const r = el.getBoundingClientRect(); setSide(Math.max(0, Math.floor(Math.min(r.width, r.height)))); };
    fit();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    window.addEventListener('resize', fit);
    return () => { ro?.disconnect(); window.removeEventListener('resize', fit); };
  }, []);

  // a constellation shown complete from the row / the done state says its English name once
  const sayFor = useRef<string | null>(null);
  useEffect(() => {
    if (!shown || !showCard || sayFor.current === shown.id) return;
    sayFor.current = shown.id;
    const t = setTimeout(() => app.say(shown.english, 'en'), inPlay ? 350 : 250);
    return () => clearTimeout(t);
  }, [shown?.id, showCard]);

  const tapStar = (i: number): void => {
    if (!inPlay || !playDef || finished) return;
    const n = playDef.stars.length;
    if (i !== step) {
      if (i < step) return; // an already lit star: nothing happens
      app.audio.sfx('wrong', { gain: 0.5 });
      setWrong(w => ({ i, n: (w?.n ?? 0) + 1 }));
      setUrge(u => u + 1);
      return;
    }
    app.audio.sfx('correct', { pitch: 2 ** ((STEPS[i] ?? STEPS[STEPS.length - 1]) / 12) });
    const next = step + 1;
    setStep(next);
    setWrong(null);
    if (next < n) return;
    // the chain is complete: pay at once (saved at once), then the show
    setFinished(true);
    if (!paying.current) {
      paying.current = true;
      const r = app.actions.observeConstellation(playDef.id);
      if (r.ok) setPaid({ reward: r.value.reward, isNew: r.value.isNew });
      else setFailed(r.error);
    }
    later(500, () => app.audio.sfx('chime'));
    later(1500, () => {
      setCardIn(true);
      if (!reduced) confetti({ count: 60 });
    });
  };

  // pearls fly from the card's chip to the Perlas chip once the card is in
  const flown = useRef(false);
  useEffect(() => {
    if (!cardIn || !paid?.reward.pearls || flown.current) return;
    flown.current = true;
    const from = cardRef.current?.querySelector('[data-pearls]');
    if (from) later(450, () => rewardBurst({ from, to: 'pearl', icon: 'pearl', amount: paid.reward.pearls ?? 0 }));
  }, [cardIn]);

  if (!pid || !info) return null;
  if (!shown) {
    return (
      <div class="s-tel">
        <Sky />
        <div class="s-tel__top"><IconButton icon="close" label="Cerrar" onClick={close} class="s-tel__close" /></div>
        <p class="s-tel__empty">Esta noche el cielo está nublado.</p>
      </div>
    );
  }

  const n = shown.stars.length;
  const seg = constellationSegments(shown);
  const chainLines = seg.slice(0, Math.max(0, lit - 1));
  const extraLines = complete ? seg.slice(n - 1) : [];
  const reviewing = !!pickedDef && !preview;
  const doneToday = !preview && !inPlay && !reviewing;
  const mode = preview ? 'preview' : inPlay ? (finished ? 'finished' : 'play') : reviewing ? 'review' : 'done';
  const isRepaso = inPlay && info.today && !info.today.isNew;
  const missing = Math.max(0, info.total - info.discovered.length);
  // opened in the done state, and now today's is not done: the game day changed meanwhile
  const newDay = doneToday && !playing && !!info.today && !info.today.done;

  return (
    <div class={cx('s-tel', `is-${mode}`)}>
      <Sky />
      <div class="s-tel__top">
        <IconButton icon="close" label="Cerrar" onClick={close} class="s-tel__close" />
        <h2 class="s-tel__title"><Icon name="telescope" size={30} />Gran Telescopio</h2>
        <span class="s-tel__chips">
          <Chip icon="pearl" value={profile?.wallet.pearls ?? 0} label="Perlas" fxTarget="pearl" size="sm" />
        </span>
      </div>

      <div class="s-tel__body">
        <div class="s-tel__fieldwrap" ref={wrapRef}>
          <div class="s-tel__lens" style={{ width: `${side}px`, height: `${side}px` }}>
            <svg class="s-tel__lines" viewBox="0 0 100 100" aria-hidden="true">
              {chainLines.map(([a, b], k) => (
                <line key={`c${a}-${b}`} class={cx('s-tel__line', inPlay && k === lit - 2 && !finished && 'is-new')} pathLength={1}
                  x1={shown.stars[a][0] * 100} y1={shown.stars[a][1] * 100} x2={shown.stars[b][0] * 100} y2={shown.stars[b][1] * 100} />
              ))}
              {extraLines.map(([a, b], k) => (
                <line key={`x${a}-${b}`} class={cx('s-tel__line', inPlay && 'is-extra')} pathLength={1} style={{ animationDelay: `${150 + k * 220}ms` }}
                  x1={shown.stars[a][0] * 100} y1={shown.stars[a][1] * 100} x2={shown.stars[b][0] * 100} y2={shown.stars[b][1] * 100} />
              ))}
            </svg>
            {shown.stars.map(([x, y], i) => {
              const on = i < lit;
              const next = inPlay && !finished && i === step;
              const wiggle = wrong && wrong.i === i;
              return (
                <button
                  key={`${shown.id}-${i}`}
                  type="button"
                  class={cx('s-tel__star', on && 'is-on', next && 'is-next', next && urge > 0 && 'is-urge', complete && 'is-done', wiggle && 'is-wrong')}
                  style={{ left: `${x * 100}%`, top: `${y * 100}%`, animationDelay: complete ? `${i * 90}ms` : undefined }}
                  onClick={() => tapStar(i)}
                  disabled={!inPlay || finished}
                  aria-label={next ? `Estrella ${i + 1}: tócala` : `Estrella ${i + 1}`}
                  data-star={i + 1}
                >
                  <span class="s-tel__star-shape" key={wiggle ? `w${wrong!.n}` : next && urge ? `u${urge}` : 's'}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR_PATH} /></svg>
                  </span>
                  <span class="s-tel__num">{i + 1}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div class="s-tel__side">
          {!showCard && (
            <div class="s-tel__hint">
              {firstTime && <EstelaLine text="Une las estrellas en orden: 1, 2, 3…" />}
              <p class="s-tel__kicker">{isRepaso ? 'Repaso de hoy' : 'Constelación del día'}</p>
              <p class="s-tel__ask">{finished ? '¡Lo lograste!' : step === 0 ? 'Toca la estrella 1.' : `Ahora la estrella ${step + 1}.`}</p>
              <p class="s-tel__count" aria-label={`${step} de ${n} estrellas`}>
                {shown.stars.map((_, i) => <span key={i} class={cx('s-tel__pip', i < step && 'is-on')} />)}
              </p>
            </div>
          )}

          {showCard && (
            <div class={cx('s-tel__card', inPlay && 'is-new')} ref={cardRef}>
              <p class="s-tel__name">{shown.name}</p>
              {shown.proper && <p class="s-tel__proper">{shown.proper}</p>}
              <button type="button" class="s-tel__en" lang="en" onClick={() => { uiSound('tap'); app.say(shown.english, 'en'); }} aria-label={`En inglés: ${shown.english}. Escuchar`}>
                <span class="s-tel__en-ic"><Icon name="speaker" size={26} mono /></span>
                <span>{shown.english}</span>
              </button>
              <p class="s-tel__fact">{shown.fact}</p>
              {inPlay && paid && <RewardRow r={paid.reward} isNew={paid.isNew} />}
              {inPlay && failed && (
                <p class="s-tel__tomorrow" role="status"><Icon name="moon" size={24} />
                  {failed === 'already_done' ? 'Hoy ya miraste por el telescopio. ¡Mañana hay otra!' : '¡Ya es otro día! Abre el telescopio otra vez.'}
                </p>
              )}
              {doneToday && (
                <p class="s-tel__tomorrow"><Icon name="moon" size={24} />
                  {newDay ? '¡Ya es otro día! Abre el telescopio otra vez.' : 'Mañana el telescopio te enseña otra.'}
                </p>
              )}
              {inPlay && (
                <Button variant="primary" size="lg" icon="sparkle" block onClick={close} class="s-tel__main">¡Qué bonita!</Button>
              )}
              {doneToday && (
                <Button variant="secondary" icon="book" block onClick={() => app.ui.replace('album', { tab: 'finds', section: 'constelacion' })} class="s-tel__main">Ver mi Álbum</Button>
              )}
              {reviewing && (
                <Button variant="secondary" icon="back" block onClick={() => setPicked(null)} class="s-tel__main">Volver</Button>
              )}
            </div>
          )}

          {!inPlay && !preview && info.discovered.length > 0 && (
            <section class="s-tel__mine" aria-label="Mis constelaciones">
              <h3 class="s-tel__mine-title">Mis constelaciones <span class="s-tel__mine-count">{info.discovered.length}/{info.total}</span></h3>
              <div class="s-tel__row">
                {info.discovered.map(c => (
                  <button key={c.id} type="button" class={cx('s-tel__tile', shown.id === c.id && 'is-sel')} onClick={() => { uiSound('tap'); sayFor.current = null; setPicked(c.id === openDef?.id ? null : c.id); }} aria-label={`${c.name}. ${c.english}`}>
                    <ConstellationArt c={c} size={64} />
                    <span class="s-tel__tile-name">{c.name}</span>
                  </button>
                ))}
              </div>
              {missing > 0 && <p class="s-tel__missing">Faltan {missing}</p>}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/** Rounded five-point star (24 grid). */
const STAR_PATH = 'M12 2.6c.5 0 .9.3 1.1.7l2.3 4.9 5.3.7c1 .1 1.4 1.3.6 2l-3.9 3.7 1 5.3c.2 1-.8 1.7-1.7 1.2L12 18.6l-4.7 2.5c-.9.5-1.9-.2-1.7-1.2l1-5.3-3.9-3.7c-.8-.7-.4-1.9.6-2l5.3-.7 2.3-4.9c.2-.4.6-.7 1.1-.7Z';

function Sky() {
  return (
    <div class="s-tel__sky" aria-hidden="true">
      {SKY.map((s, i) => (
        <span key={i} class="s-tel__twinkle" style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.s}px`, height: `${s.s}px`, animationDelay: `${s.d}s`, animationDuration: `${s.t}s` }} />
      ))}
      <span class="s-tel__vignette" />
    </div>
  );
}

function EstelaLine({ text }: { text: string }) {
  const thumb = useThumb({ kind: 'npc', npc: 'estela', size: 96 });
  return (
    <div class="s-tel__estela">
      <span class="s-tel__estela-pic">{thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="star" size={34} />}</span>
      <p class="s-tel__estela-bubble"><b>Estela</b>{text}</p>
    </div>
  );
}

function RewardRow({ r, isNew }: { r: Reward; isNew: boolean }) {
  const parts: { icon: IconName; text: string; key: string; pearls?: boolean }[] = [];
  if (r.pearls) parts.push({ icon: 'pearl', text: `+${r.pearls}`, key: 'p', pearls: true });
  if (r.xp) parts.push({ icon: 'xp', text: `+${r.xp}`, key: 'x' });
  for (const [k, b] of (r.boxes ?? []).entries()) parts.push({ icon: BOX_ICON[b] ?? 'gift', text: BOX_NAME[b] ?? 'Caja', key: `b${k}` });
  if (r.items?.length) parts.push({ icon: 'sparkle', text: 'Calcomanía', key: 's' });
  return (
    <div class="s-tel__rewards">
      {parts.map(p => (
        <span key={p.key} class="s-tel__reward" data-pearls={p.pearls ? '' : undefined}><Icon name={p.icon} size={28} />{p.text}</span>
      ))}
      <span class="s-tel__badge">{isNew ? <><Icon name="book" size={22} />Nueva en tu Álbum</> : <><Icon name="refresh" size={22} />¡Repaso!</>}</span>
    </div>
  );
}

defineScreen({ id: 'telescope', layout: 'full', ownsRewards: true, component: TelescopeScreen });

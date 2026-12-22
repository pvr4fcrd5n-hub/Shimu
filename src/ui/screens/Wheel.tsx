/**
 * La Rueda de la Fortuna (docs/GAME_DESIGN.md §7c), three screens over the live island:
 *   wheel      (sheet)  while it is being built: what the family has put in, who gave how much, and
 *                       putting pearls in. The price is always said before ("¿Poner 50 perlas?").
 *   wheelShow  (bare)   a stage being built: hammers, dust, and Castor's words. Once per stage and player.
 *   wheelRide  (bare)   up in a cabin: one button, "Bajar". It turns for as long as one stays.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { town, type TownView } from '../../core/selectors';
import type { TownGiver } from '../../core/town';
import { TOWN_PROJECTS } from '../../data/town';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { AvatarFrame, Button, ConfirmDialog, Icon, Panel, confetti, cx, formatNumber, toast, uiSound, useCountUp } from '../kit';
import { NpcPortrait, Price, centerOf, useNope, useOnce } from './shop/parts';
import { WheelArt } from './wheel/WheelArt';
import './Wheel.css';

const DEF = TOWN_PROJECTS.wheel;

// ───────────── putting pearls in ─────────────

function WheelScreen({ close }: ScreenComponentProps<'wheel'>) {
  const app = useApp();
  const pid = useProfileId();
  const v = useSave(s => (pid ? town(s, pid, 'wheel') : null), [pid]);
  const [ask, setAsk] = useState<number | null>(null);
  const [shakeKey, shake] = useNope();
  const [thanks, setThanks] = useState(0);
  const once = useOnce();
  const jar = useRef<HTMLDivElement>(null);
  const shown = useCountUp(v?.given ?? 0);

  // built while this was open (a brother or a sister just finished it): there is nothing left to put in,
  // not even with the question on the screen
  const done = !!v?.done;
  useEffect(() => { if (done) close(); }, [done]);
  // …and if they put some in meanwhile, the question must not promise more than still fits
  const lacks = v?.next?.missing ?? 0;
  useEffect(() => { if (ask !== null && ask > lacks) setAsk(null); }, [lacks]);
  if (!v?.next) return null;

  const stage = DEF.stages[v.next.index]!;
  const tap = (n: number): void => {
    if (v.pearls < n) { shake(); toast({ text: `Te faltan ${n - v.pearls} perlas. ¡Las tareas y las aventuras dan!`, icon: 'pearl', tone: 'lilac', id: 'wheel-short' }); return; }
    setAsk(n);
  };
  const pay = once((n: number) => {
    setAsk(null);
    const r = app.actions.giveToTown('wheel', n);
    if (!app.ok(r) || !r.ok) return;
    app.audio.sfx('buy');
    const at = centerOf(jar.current);
    if (at) confetti({ origin: at, count: 14 });
    if (r.value.finished) {
      confetti({ count: 60 });
      close();
      app.ui.open('wheelShow', { stage: r.value.state.stage });
      return;
    }
    setThanks(k => k + 1);
  });

  return (
    <Panel
      title={DEF.name} icon="wheel" iconTone="berry" onClose={close} class="s-whl"
      footer={
        <div class="s-whl__give">
          <p class="s-whl__ask"><b>¿Cuántas pones?</b><span>Tienes <Price value={v.pearls} size={22} /></span></p>
          <div class={cx('s-whl__amounts', shakeKey > 0 && 's-ppl-nope')} key={`n${shakeKey}`}>
            {v.offers.map(n => (
              <button key={n} type="button" class={cx('s-whl__amount', v.pearls < n && 'is-short', n === v.next!.missing && 'is-last')} onClick={() => { uiSound('tap'); tap(n); }} aria-label={n === v.next!.missing ? `Poner lo que falta: ${n} perlas` : `Poner ${n} perlas`}>
                <span class="s-whl__n"><Icon name="pearl" size={24} /><b>{formatNumber(n)}</b></span>
                {n === v.next!.missing && <small>lo que falta</small>}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div class="s-whl__hero" ref={jar}>
        <WheelArt built={v.stage} class={cx('s-whl__art', thanks > 0 && 'is-glad')} key={`a${thanks}`} />
        <div class="s-whl__sum">
          <p class="s-whl__lead">La familia lleva</p>
          <p class="s-whl__num"><b class="t-num">{formatNumber(shown)}</b><span>de {formatNumber(v.total)}</span></p>
          <StageBar v={v} />
        </div>
      </div>
      <section class="s-whl__now">
        <NpcPortrait npc={DEF.builder} size={64} />
        <div>
          <p class="s-whl__stage">{stage.name}</p>
          <p class="s-whl__about">{stage.about}</p>
          <p class="s-whl__left">Faltan <Price value={v.next.missing} size={22} /></p>
        </div>
      </section>
      <section class="s-whl__fam" aria-label="Lo que ha puesto cada quien">
        {v.givers.map(g => <Giver key={g.id} g={g} me={g.id === pid} />)}
      </section>
      <ConfirmDialog
        open={ask !== null}
        title={`¿Poner ${ask ?? 0} perlas?`}
        message={ask === v.next.missing ? <>¡Con eso se termina esta parte! Te quedan {formatNumber(Math.max(0, v.pearls - (ask ?? 0)))}.</> : <>Te quedan {formatNumber(Math.max(0, v.pearls - (ask ?? 0)))}.</>}
        icon="pearl" iconTone="lilac" confirmLabel="Sí, ponerlas" cancelLabel="No, volver"
        onConfirm={() => { if (ask !== null) pay(ask); }} onCancel={() => setAsk(null)}
      />
    </Panel>
  );
}

/** Four stretches, as long as each stage costs; the one being paid fills up. */
function StageBar({ v }: { v: TownView }) {
  const costs = CONFIG.town.projects.wheel;
  return (
    <div class="s-whl__bar" role="progressbar" aria-label="Lo que lleva la familia" aria-valuemin={0} aria-valuemax={v.total} aria-valuenow={Math.min(v.given, v.total)}>
      {DEF.stages.map((s, i) => {
        const full = i < v.stage, now = v.next?.index === i;
        return (
          <span key={s.name} class={cx('s-whl__part', full && 'is-full', now && 'is-now')} style={{ flexGrow: costs[i] }}>
            <i style={{ width: `${full ? 100 : now ? Math.max(6, (v.next!.have / v.next!.cost) * 100) : 0}%` }} />
            {full && <Icon name="check" size={16} mono />}
          </span>
        );
      })}
    </div>
  );
}

function Giver({ g, me }: { g: TownGiver; me: boolean }) {
  const outfit = useSave(s => s.profiles[g.id]?.outfit ?? {}, [g.id]);
  const face = useThumb({ kind: 'avatar', avatar: g.avatar, outfit, pose: 'bust', size: 128 });
  return (
    <div class="s-whl__who">
      <AvatarFrame src={face} label={g.name} size={44} tone={me ? 'berry' : 'lilac'} />
      <span class="s-whl__gave"><b>{me ? 'Tú' : g.name}</b><Price value={g.given} size={20} /></span>
    </div>
  );
}

// ───────────── a stage being built ─────────────

function WheelShowScreen({ props, close }: ScreenComponentProps<'wheelShow'>) {
  const app = useApp();
  const pid = useProfileId();
  const v = useSave(s => (pid ? town(s, pid, 'wheel') : null), [pid]);
  const [built, setBuilt] = useState(false);
  const [from] = useState(v?.seen ?? 0);
  const many = props.stage - from > 1, all = props.stage >= DEF.stages.length;
  const stage = DEF.stages[props.stage - 1];

  useLayoutEffect(() => {
    let seen = false;
    const see = (): void => { if (seen) return; seen = true; app.actions.seeTown('wheel'); };
    const off = app.world.on('wheelSound', what => {
      if (what === 'hammer') app.audio.sfx('build');
      if (what !== 'built') return;
      see(); // the building changes inside the cloud of dust
      app.audio.sfx('dayComplete');
      confetti({ count: all ? 110 : 60 });
      setBuilt(true);
      if (stage) app.say(stage.cheer, 'es', { who: DEF.builder });
    });
    app.world.wheel({ op: 'show', stage: props.stage });
    // a device that cannot show it (or takes too long) still gets the new building and the button
    const late = window.setTimeout(() => { see(); setBuilt(true); }, 9000);
    return () => { off(); clearTimeout(late); see(); };
  }, []);

  if (!stage) return null;
  const ride = (): void => { close(); app.ui.open('wheelRide', {}); };
  return (
    <div class="s-wshow">
      {!built ? <p class="s-wshow__wait" role="status"><Icon name="wheel" size={30} />¡A construir!</p> : (
        <div class="s-wshow__card" role="status">
          <NpcPortrait npc={DEF.builder} size={76} />
          <div class="s-wshow__text">
            <p class="s-wshow__title">{many && !all ? '¡Cuánto avanzó la familia!' : stage.done}</p>
            <p class="s-wshow__line">{stage.cheer}</p>
          </div>
          {all && v && (
            <p class="s-wshow__fam">{v.givers.filter(g => g.given > 0).map(g => <span key={g.id}>{g.id === pid ? 'Tú' : g.name} <Price value={g.given} size={18} /></span>)}</p>
          )}
          <div class="s-wshow__go">
            {all ? <><Button variant="secondary" size="md" onClick={close}>Luego</Button><Button size="md" icon="wheel" onClick={ride}>¡Subirme!</Button></> : <Button size="md" onClick={close}>¡Genial!</Button>}
          </div>
        </div>
      )}
    </div>
  );
}

// ───────────── the ride ─────────────

const CURTAIN_MS = 540, HOLD_MS = 320;

function WheelRideScreen({ close }: ScreenComponentProps<'wheelRide'>) {
  const app = useApp();
  const leaving = useRef(false);
  useLayoutEffect(() => {
    app.world.wheel({ op: 'ride' });
    app.audio.sfx('rideOn');
    return app.world.on('wheelSound', what => { if (what === 'top') app.audio.sfx('rideBell', { gain: 0.6 }); });
  }, []);
  // down through a soft cloud, wherever the cabin is
  const down = (): void => {
    if (leaving.current) return;
    leaving.current = true;
    app.audio.sfx('whoosh', { gain: 0.5 });
    app.ui.set({ curtain: '' });
    window.setTimeout(() => {
      close();
      window.setTimeout(() => { if (app.ui.get().curtain === '') app.ui.set({ curtain: null }); }, HOLD_MS);
    }, CURTAIN_MS);
  };
  return (
    <div class="s-wride">
      <Button hud size="lg" variant="secondary" onClick={down} class="s-wride__down">Bajar</Button>
    </div>
  );
}

defineScreen({ id: 'wheel', layout: 'sheet', world: 'explore', component: WheelScreen });
defineScreen({ id: 'wheelShow', layout: 'bare', world: 'wheel', component: WheelShowScreen, insets: (w, h) => ({ bottom: Math.round(h * (w < h ? 0.22 : 0.28)) }) });
defineScreen({ id: 'wheelRide', layout: 'bare', world: 'wheel', component: WheelRideScreen, insets: (_w, h) => ({ bottom: h < 480 ? 66 : 0 }) });

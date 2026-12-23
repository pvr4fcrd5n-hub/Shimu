/**
 * Regalos, opening one (`present`, bare, world mode 'gift', the table's side 'open'): three touches, on the
 * present or on the button. The bow comes undone, the paper opens, the lid flies off. A touch that comes while the
 * last one is still being shown counts once. `openGift` is told at the third, before the lid flies: until
 * then nothing has happened and the present waits as it was.
 *   up      the thing, its English word, and what fits it (ponérmelo, ponerlo en mi casita); its pearls if they had it
 *   thanks  four postcards, only if they want
 * Others that wait are opened one after the other without leaving the table.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { itemEnglish } from '../../data';
import { otherProfiles, present, readAloud } from '../../core/selectors';
import { drawnOutfit } from '../../core/dye';
import { giftsWaiting } from '../../core/gifts';
import type { GiftMoment } from '../../engine/api';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave } from '../app/context';
import { Button, Chip, Icon, IconButton, confetti, formatNumber, prefersReducedMotion, rewardBurst, uiSound } from '../kit';
import { Face, Line, Postcard, Seal, Sheetlet, Veil, giftInsets, lookOf, useCalm, useFree, useStepBack, useTable } from './gift/shared';
import { Thanks, thanksLine, thanksTitle } from './gift/thanks';
import { centerOf } from './shop/parts';

/** What each touch does, what the button calls it, and what the world says when it is over (with how long to wait for it). */
const STEPS: { label: string; hint: string; done: GiftMoment; ms: number }[] = [
  { label: '¡Desatar!', hint: 'Toca el regalo', done: 'bow', ms: 4000 },
  { label: '¡Abrir el papel!', hint: '¡Otra vez!', done: 'paper', ms: 5000 },
  { label: '¡Destapar!', hint: '¡Una más!', done: 'thing', ms: 7000 },
];

type Placed = 'house' | 'garden' | 'full';

function PresentScreen({ props, close }: ScreenComponentProps<'present'>) {
  const app = useApp();
  const { audio, world } = app;
  const pid = useProfileId(), me = useProfile();
  const waiting = useSave((s, env) => (pid ? giftsWaiting(s, pid, env.data) : []), [pid]);
  // the present asked for, or the oldest that waits when that one is open already
  const [letter, setLetter] = useState(() => (waiting.some(w => w.letterId === props.letter) ? props.letter : waiting[0]?.letterId ?? props.letter));
  const info = useSave((s, env) => (pid ? present(s, env, pid, letter) : null), [pid, letter]);
  const giver = useSave(s => (pid ? otherProfiles(s, pid).find(o => o.id === info?.from.id) ?? null : null), [pid, info?.from.id]);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  /** Touches already shown (0 … 3), and the one being shown now. */
  const [step, setStep] = useState(0);
  const at = useRef({ step: 0, busy: false, next: false });
  /** Pearls that came out instead (0 = the thing itself); null before the third touch. */
  const [pearls, setPearls] = useState<number | null>(null);
  const [view, setView] = useState<'thing' | 'thanks'>('thing');
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [purse, setPurse] = useState<number | null>(null);
  const [thanked, setThanked] = useState(false);
  const table = useTable(), big = useRef<HTMLDivElement>(null);
  const up = step === 3, phase = !up ? 'closed' : view;
  const { panel, root } = useFree(phase, true);
  const calm = useCalm(up, view, letter);

  // ── the table: this present, and the player behind it ──
  const player = me ? { avatar: me.avatar, outfit: drawnOutfit(me, me.outfit) } : null;
  useLayoutEffect(() => {
    if (player && info) world.setGift({ side: 'open', player, item: info.item, doll: player.avatar.species, look: lookOf(info.wrap), card: info.wrap.card });
  }, [letter, JSON.stringify(player)]);
  useEffect(() => {
    if (!info || !aloud) return;
    const t = setTimeout(() => app.say(info.phrase, 'es'), 900);
    return () => clearTimeout(t);
  }, [letter]);
  // it is not there (thrown away on another device, or an old notice): nothing to open
  const gone = !info || (info.opened && pearls === null);
  useEffect(() => { if (gone) close(); }, [gone]);

  // ── three touches ──
  const touch = (): void => {
    const a = at.current;
    if (!info || a.step >= 3) return;
    if (a.busy) { a.next = a.step < 2; return; } // (one eager touch is kept, not more)
    const n = a.step, s = STEPS[n]!;
    if (n === 2) {
      const r = app.ok(app.actions.openGift(letter));
      if (!r) return;
      setPearls(r.pearls);
    }
    a.busy = true;
    table.cue({ op: 'open', step: (n + 1) as 1 | 2 | 3 });
    table.wait(s.done, s.ms, () => {
      a.busy = false; a.step = n + 1;
      setStep(n + 1);
      if (a.next) { a.next = false; live.current(); }
    });
  };
  const live = useRef(touch);
  live.current = touch;
  useEffect(() => world.on('giftTouch', () => live.current()), []);

  // the thing is up: its word, and its pearls if they had one
  useEffect(() => {
    if (!up || !info) return;
    if (!prefersReducedMotion()) confetti({ count: 60 });
    const en = itemEnglish(info.item);
    if (!pearls) { const t = setTimeout(() => { if (en) app.say(en, 'en'); }, 900); return () => clearTimeout(t); }
    setPurse(app.game.store.get().profiles[pid!]!.wallet.pearls - pearls);
    const t = setTimeout(() => {
      table.cue({ op: 'pearls' });
      setPurse(p => (p ?? 0) + pearls);
      rewardBurst({ from: centerOf(big.current) ?? { x: window.innerWidth / 2, y: window.innerHeight / 3 }, to: 'pearl', icon: 'pearl', amount: pearls });
    }, 1300);
    return () => clearTimeout(t);
  }, [up, letter]);

  // it is on its way out of the box: nobody leaves without seeing it
  const coming = pearls !== null && !up;
  useStepBack(() => { if (view === 'thanks') { setView('thing'); return true; } return coming; });

  if (!me || !info || gone) return null;
  const def = app.game.data.items[info.item], slot = def?.outfit?.slot, garden = !!def?.furniture?.outdoor;
  const worn = !!slot && me.outfit[slot] === info.item;
  const rest = waiting.filter(w => w.letterId !== letter);
  const ride = slot === 'ride';

  const next = calm((): void => {
    audio.stopSay();
    at.current = { step: 0, busy: false, next: false };
    setStep(0); setPearls(null); setPlaced(null); setPurse(null); setThanked(false); setView('thing');
    setLetter(rest[0]!.letterId);
  });
  const wear = calm((): void => { if (!app.ok(app.actions.equip(info.item))) return; audio.sfx('equip'); table.cue({ op: 'cheer' }); });
  const place = calm((): void => {
    const where = garden ? 'garden' : 'house', r = app.actions.placeFurniture(info.item, undefined, where);
    // no room for it: it stays in the Mochila, and that is said without a scolding sound
    if (!r.ok) { audio.sfx('hint'); setPlaced('full'); return; }
    audio.sfx('land'); setPlaced(where); table.cue({ op: 'cheer' });
  });
  const visit = calm((): void => { app.ui.home(); app.ui.open('room', { place: garden ? 'garden' : 'house' }); });

  const home = garden ? 'jardín' : 'casita';
  const text = thanked ? thanksLine(info)
    : pearls ? `Ya tenías uno igual. ¡Aquí están sus ${formatNumber(pearls)} perlas!`
    : slot ? (worn ? (ride ? '¡Ya puedes pasear por las islas!' : '¡Te queda increíble!') : 'Ya está en tu Ropa.')
    : placed === 'full' ? `No hay lugar en tu ${home}. Te espera en tu Mochila.` : placed ? `¡Ya está en tu ${home}!` : 'Ya está en tu Mochila.';

  return (
    <div class="gf" ref={root} data-phase={phase} data-step={step} data-item={up ? info.item : ''} data-letter={letter}>
      <div class="gf-aim" ref={big} aria-hidden="true" />
      {purse !== null && <Chip icon="pearl" value={purse} label="Perlas" hud fxTarget="pearl" class="gf-pearls" />}

      {!up && <div class="gf-line is-plain is-hint" key={`h${step}`}><Icon name="hand" size={32} /><span class="gf-line__text"><b>{STEPS[step]!.hint}</b></span></div>}
      {up && <Line k={letter} name={info.name} en={itemEnglish(info.item)} />}

      {!up && (
        <Sheetlet innerRef={panel} class="is-free is-closed" title={<span class="gf-from">{info.by ? <Seal by={info.by} size={52} /> : <Face card={giver} size={52} />}<span>Un regalo de {info.by?.of ?? info.from.name}</span></span>} onClose={coming ? null : close}
          footer={<Button size="lg" block icon="gift" sound={false} onClick={() => (at.current.step || at.current.busy ? touch : calm(touch))()} class="gf-open" data-step={step}>{STEPS[step]!.label}</Button>}>
          <div class="gf-note"><Postcard card={info.wrap.card} text={info.phrase} /><IconButton icon="speaker" tone="sky" size="md" label="Escuchar la tarjeta" onClick={() => app.say(info.phrase, 'es')} /></div>
        </Sheetlet>
      )}
      {up && view === 'thing' && (
        <Sheetlet innerRef={panel} class="is-free is-up" title={pearls ? '¡Perlas para ti!' : '¡Es para ti!'} onClose={calm(close)}
          footer={
            <>
              {!pearls && slot && !worn && <Button variant="good" size="lg" block icon={ride ? 'ride' : 'shirt'} onClick={wear}>{ride ? '¡Subirme!' : '¡Ponérmelo!'}</Button>}
              {!pearls && !slot && !placed && <Button variant="good" size="lg" block icon={garden ? 'flower' : 'home'} onClick={place}>Ponerlo en mi {home}</Button>}
              {!pearls && !slot && (placed === 'house' || placed === 'garden') && <Button variant="good" size="lg" block icon={garden ? 'flower' : 'home'} onClick={visit}>Ver mi {home}</Button>}
              {info.canThank && <Button size="lg" block icon="heart" onClick={calm(() => { audio.gift('card'); setView('thanks'); })}>Dar las gracias</Button>}
              {rest.length > 0 && <Button tone="honey" size="lg" block icon="gift" onClick={next}>Abrir otro ({rest.length})</Button>}
              {!rest.length && <Button variant="secondary" size="lg" block onClick={calm(close)}>Volver</Button>}
            </>
          }>
          <p class="gf-say" role="status" key={text}><Icon name={thanked ? 'heart' : pearls ? 'pearl' : slot ? (worn ? 'sparkle' : 'outfits') : placed === 'house' ? 'home' : placed === 'garden' ? 'flower' : 'bag'} size={34} />{text}</p>
        </Sheetlet>
      )}
      {up && view === 'thanks' && (
        <Sheetlet innerRef={panel} class="is-free" title={thanksTitle(info)} onClose={() => { uiSound('close'); setView('thing'); }}>
          <Thanks letter={letter} onSent={() => { setThanked(true); setView('thing'); table.cue({ op: 'cheer' }); }} />
        </Sheetlet>
      )}
      <Veil />
    </div>
  );
}

defineScreen({ id: 'present', layout: 'bare', world: 'gift', insets: giftInsets, ownsRewards: true, component: PresentScreen });

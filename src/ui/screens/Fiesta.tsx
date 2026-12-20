/**
 * Fiesta de Invierno: two modal screens.
 *
 * Piñata (`pinata`, modal): once a day in the season (`fiesta`, `hitPinata`).
 *   ready    the star piñata swings; "¡Pégale 3 veces!" with three dots; each tap cracks it more
 *   broken   the points fly, candies fall, the pearls fly into the Perlas chip; what came out
 *            (pearls, a candy, and on gift days a fiesta piece with "Ponérmelo")
 *   rested   already hit today → the piñata sleeps: "¡Ya le pegaste hoy! Vuelve mañana."
 *   season   the hits so far on a little track with gift marks, and how many hits to the next gift
 *   off      out of season → "La piñata vuelve el 16 de diciembre."
 *
 * Rosca de Reyes (`rosca`, modal): Jan 5–6, once (`cutRosca`).
 *   ready    the rosca on its plate, "Partir la rosca"
 *   cut      a slice slides out and the Corona de Reyes rises with rays → "Ponérmela" (`equip`)
 *   done     already cut → the crown and "¡Feliz Día de Reyes!"; off season → when it comes.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { fiesta } from '../../core/selectors';
import type { ItemId } from '../../core/types';
import { inSeason } from '../../core/util/time';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave } from '../app/context';
import { Button, Chip, Icon, Panel, confetti, cx, prefersReducedMotion, rewardBurst } from '../kit';
import { PinataArt, RoscaArt } from './fiesta/FiestaArt';
import { ItemPic, useOnce } from './shop/parts';
import './Fiesta.css';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** "12-16" → "16 de diciembre". */
function monthDay(md: string): string {
  const [m, d] = md.split('-').map(Number);
  return `${d} de ${MONTHS[(m - 1) % 12]}`;
}

const TAPS = 3;

function useLater() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const reduced = prefersReducedMotion();
  return (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, reduced ? Math.min(ms, 60) : ms)); };
}

/** Wear a piece; returns true when it worked. */
function useWear() {
  const app = useApp();
  const profile = useProfile();
  const [worn, setWorn] = useState<Record<string, boolean>>({});
  const isOn = (item: ItemId): boolean => {
    const slot = app.game.data.items[item]?.outfit?.slot;
    return !!worn[item] || (!!slot && profile?.outfit[slot] === item);
  };
  const wear = (item: ItemId): void => {
    if (!app.ok(app.actions.equip(item))) return;
    app.audio.sfx('equip');
    app.world.emote('spin');
    setWorn(w => ({ ...w, [item]: true }));
  };
  return { isOn, wear };
}

// ───────────── Piñata ─────────────

interface Haul { pearls: number; items: ItemId[]; hit: number }

function PinataScreen({ close }: ScreenComponentProps<'pinata'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const info = useSave((s, env) => (pid ? fiesta(s, env, pid) : null), [pid]);
  const pearls = profile?.wallet.pearls ?? 0;
  const [taps, setTaps] = useState(0);
  const [haul, setHaul] = useState<Haul | null>(null);
  const [showLoot, setShowLoot] = useState(false);
  const [wallet, setWallet] = useState(pearls);
  const stage = useRef<HTMLButtonElement>(null);
  const loot = useRef<HTMLDivElement>(null);
  const later = useLater();
  const broke = useRef(false); // a fast extra tap must not hit the piñata twice
  const { isOn, wear } = useWear();
  useEffect(() => { if (!haul) setWallet(pearls); }, [pearls, haul]);
  if (!info || !profile) return null;

  const data = app.game.data;
  const piece = haul?.items.find(i => i !== data.candy);
  const state: 'ready' | 'broken' | 'rested' | 'off' = haul ? 'broken' : !info.active ? 'off' : info.canHitPinata ? 'ready' : 'rested';

  const tap = (): void => {
    if (state !== 'ready' || haul || broke.current) return;
    const n = taps + 1;
    app.audio.sfx('pinataHit', { pitch: 1 + n * 0.1 });
    setTaps(n);
    if (n < TAPS) return;
    broke.current = true;
    const r = app.ok(app.actions.hitPinata());
    if (!r) { broke.current = false; setTaps(0); return; }
    setHaul(r);
    app.audio.sfx('pinataBreak');
    if (!prefersReducedMotion()) confetti({ origin: stage.current ?? undefined, count: 90 });
    later(900, () => {
      setShowLoot(true);
      app.audio.sfx('pearl');
      later(200, () => {
        rewardBurst({
          from: loot.current?.querySelector('.s-fst__lootPearls') ?? loot.current ?? stage.current ?? { x: innerWidth / 2, y: innerHeight / 2 },
          to: 'pearl', icon: 'pearl', amount: r.pearls,
          onArrive: () => setWallet(w => w + r.pearls),
        });
        if (r.items.some(i => i !== data.candy)) { app.audio.sfx('rare'); confetti({ count: 70 }); }
      });
    });
  };

  const prompt = taps === 0 ? '¡Pégale 3 veces!' : taps === 1 ? '¡Otra vez!' : '¡Una más!';

  return (
    <Panel
      title="Piñata"
      icon="star"
      iconTone="berry"
      onClose={close}
      class={cx('s-fst', 's-fst--pinata', `is-${state}`)}
      headerExtra={<Chip icon="pearl" value={wallet} label="Perlas" fxTarget="pearl" size="sm" />}
      footer={state !== 'ready' ? (
        <div class="s-fst__foot">
          <Button variant="good" icon="check" block onClick={close} disabled={state === 'broken' && !showLoot}>¡Listo!</Button>
        </div>
      ) : undefined}
    >
      <div class="s-fst__body">
        <button
          ref={stage}
          type="button"
          class={cx('s-fst__stage', `tap-${taps}`)}
          onClick={tap}
          disabled={state !== 'ready'}
          aria-label={state === 'ready' ? `Pegarle a la piñata (${taps} de ${TAPS})` : 'La piñata'}
        >
          <span class="s-fst__sky" aria-hidden="true" />
          <span class="s-fst__swing" key={taps}>
            <PinataArt hits={haul ? 3 : taps} broken={!!haul} sleepy={state === 'rested' || state === 'off'} />
          </span>
          {state === 'ready' && taps > 0 && (
            <span class="s-fst__pow" key={`p${taps}`} aria-hidden="true">{taps === 1 ? '¡Pum!' : '¡Pas!'}</span>
          )}
        </button>

        {/* the words, prizes and the season's string: a column beside the piñata on a sideways phone */}
        <div class="s-fst__side">
        {state === 'ready' && (
          <div class="s-fst__prompt">
            <p class="s-fst__say" key={taps}>{prompt}</p>
            <span class="s-fst__dots" aria-hidden="true">
              {Array.from({ length: TAPS }, (_, i) => <i key={i} class={cx(i < taps && 'is-on')}><Icon name="star" size={22} mono /></i>)}
            </span>
          </div>
        )}

        {state === 'broken' && haul && (
          <div class={cx('s-fst__loot', showLoot && 'is-in')} ref={loot} aria-live="polite">
            <h3 class="s-fst__big">¡Se rompió!</h3>
            {showLoot && (
              <div class="s-fst__lootRow">
                <span class="s-fst__lootItem s-fst__lootPearls" style={{ '--i': 0 } as Record<string, number>}>
                  <span class="s-fst__lootPic tone-sky"><Icon name="pearl" size={56} /></span>
                  <b>+{haul.pearls} perlas</b>
                </span>
                <span class="s-fst__lootItem" style={{ '--i': 1 } as Record<string, number>}>
                  <ItemPic item={data.candy} size={84} tone="honey" />
                  <b>{CONFIG.fiesta.pinataCandy > 1 ? `${CONFIG.fiesta.pinataCandy} ` : ''}{data.items[data.candy]?.name ?? 'Dulce'}</b>
                </span>
              </div>
            )}
            {showLoot && piece && (
              <div class="s-fst__piece">
                <span class="s-fst__rays" aria-hidden="true" />
                <ItemPic item={piece} size={108} tone="lilac" />
                <span class="s-fst__pieceText">
                  <small>¡Regalo especial de la fiesta!</small>
                  <b>{data.items[piece]?.name ?? 'Ropa de fiesta'}</b>
                </span>
                <span class="s-fst__act">
                  {isOn(piece)
                    ? <span class="s-fst__worn"><Icon name="check" size={22} mono />¡Te queda increíble!</span>
                    : <Button size="md" variant="primary" icon="outfits" onClick={() => wear(piece)}>Ponérmelo</Button>}
                </span>
              </div>
            )}
          </div>
        )}

        {state === 'rested' && (
          <div class="s-fst__note">
            <h3 class="s-fst__big">¡Ya le pegaste hoy!</h3>
            <p>La piñata está descansando. Vuelve mañana por más dulces.</p>
          </div>
        )}

        {state === 'off' && (
          <div class="s-fst__note">
            <h3 class="s-fst__big">La piñata está guardada</h3>
            <p>Vuelve el <b>{monthDay(CONFIG.fiesta.season.from)}</b>, con la Fiesta de Invierno.</p>
          </div>
        )}

        {info.active && <SeasonTrack hits={haul ? haul.hit : info.hits} next={haul ? CONFIG.fiesta.pieceHitDays.find(h => h > haul.hit) ?? null : info.nextPieceAt} />}
        </div>
      </div>
    </Panel>
  );
}

/** Hits of this season as candies on a string, with a gift on every gift day. */
function SeasonTrack({ hits, next }: { hits: number; next: number | null }) {
  const app = useApp();
  const days = CONFIG.fiesta.pieceHitDays;
  const total = days[days.length - 1] ?? 12;
  const pieces = app.game.data.fiestaPieces;
  const nextPiece = next !== null ? pieces[days.indexOf(next)] : undefined;
  const left = next !== null ? next - hits : 0;
  return (
    <section class="s-fst__track" aria-label={`Llevas ${hits} de ${total} golpes de piñata`}>
      <ol class="s-fst__beads">
        {Array.from({ length: total }, (_, i) => {
          const n = i + 1;
          const gift = days.includes(n);
          const on = n <= hits;
          return (
            <li key={n} class={cx('s-fst__bead', gift && 'is-gift', on && 'is-on', n === next && 'is-next')}>
              {gift ? <Icon name={on ? 'check' : 'gift'} size={gift && !on ? 26 : 18} mono={on} /> : null}
            </li>
          );
        })}
      </ol>
      <p class="s-fst__trackText">
        {nextPiece ? (
          <>
            <ItemPic item={nextPiece} size={44} tone="lilac" />
            <span>{left <= 1 ? <>¡En el próximo golpe sale <b>{app.game.data.items[nextPiece]?.name}</b>!</> : <>Te faltan <b>{left} golpes</b> para el próximo regalo.</>}</span>
          </>
        ) : (
          <><Icon name="trophy" size={36} /><span>¡Ya tienes todos los regalos de la fiesta!</span></>
        )}
      </p>
    </section>
  );
}

// ───────────── Rosca de Reyes ─────────────

function RoscaScreen({ close }: ScreenComponentProps<'rosca'>) {
  const app = useApp();
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? { ...fiesta(s, env, pid), window: inSeason(env.day, CONFIG.fiesta.rosca) } : null), [pid]);
  const [got, setGot] = useState<ItemId | null>(null);
  const [shown, setShown] = useState(false);
  const pic = useRef<HTMLDivElement>(null);
  const later = useLater();
  const once = useOnce();
  const { isOn, wear } = useWear();
  if (!info) return null;

  const crown = app.game.data.reyesCrown;
  const crownName = app.game.data.items[crown]?.name ?? 'Corona de Reyes';
  const state: 'ready' | 'cut' | 'done' | 'off' = got ? 'cut' : info.rosca ? 'ready' : info.window ? 'done' : 'off';

  const cut = once((): void => {
    const r = app.ok(app.actions.cutRosca());
    if (!r) return;
    setGot(r);
    app.audio.sfx('whoosh');
    later(650, () => {
      setShown(true);
      app.audio.sfx('rare');
      if (!prefersReducedMotion()) confetti({ origin: pic.current ?? undefined, count: 100 });
    });
  });

  const crownBlock = (title: string) => (
    <div class="s-fst__crown" ref={pic}>
      <span class="s-fst__rays" aria-hidden="true" />
      <ItemPic item={crown} size={120} tone="honey" />
      <span class="s-fst__pieceText">
        <small>{title}</small>
        <b>{crownName}</b>
      </span>
      <span class="s-fst__act">
        {isOn(crown)
          ? <span class="s-fst__worn"><Icon name="check" size={22} mono />¡Te queda increíble!</span>
          : <Button size="md" variant="primary" icon="crown" onClick={() => wear(crown)}>Ponérmela</Button>}
      </span>
    </div>
  );

  return (
    <Panel
      title="Rosca de Reyes"
      icon="crown"
      iconTone="honey"
      onClose={close}
      class={cx('s-fst', 's-fst--rosca', `is-${state}`)}
      footer={
        <div class="s-fst__foot">
          {state === 'ready'
            ? <Button variant="primary" icon="star" block onClick={cut}>Partir la rosca</Button>
            : <Button variant="good" icon="check" block onClick={close} disabled={state === 'cut' && !shown}>¡Listo!</Button>}
        </div>
      }
    >
      <div class="s-fst__body">
        <div class={cx('s-fst__table', (state === 'cut' || state === 'done') && 'is-cut')}>
          <RoscaArt cut={state === 'cut' || state === 'done'} />
          {state === 'off' && <span class="s-fst__cover" aria-hidden="true"><Icon name="calendar" size={56} /></span>}
        </div>

        <div class="s-fst__side">
        {state === 'ready' && (
          <div class="s-fst__note">
            <h3 class="s-fst__big">¡Llegó la Rosca de Reyes!</h3>
            <p>Parte tu rebanada. ¿Qué sorpresa trae escondida?</p>
          </div>
        )}
        {state === 'cut' && shown && crownBlock('¡En tu rebanada salió la…')}
        {state === 'cut' && !shown && <p class="s-fst__say">¡A ver, a ver…!</p>}
        {state === 'done' && (
          <>
            <div class="s-fst__note">
              <h3 class="s-fst__big">¡Feliz Día de Reyes!</h3>
              <p>Ya partiste tu rosca este año.</p>
            </div>
            {crownBlock('Tu premio de la rosca')}
          </>
        )}
        {state === 'off' && (
          <div class="s-fst__note">
            <h3 class="s-fst__big">Todavía no es Día de Reyes</h3>
            <p>La Rosca de Reyes llega el <b>{monthDay(CONFIG.fiesta.rosca.from)}</b>.</p>
          </div>
        )}
        </div>
      </div>
    </Panel>
  );
}

defineScreen({ id: 'pinata', layout: 'modal', component: PinataScreen });
defineScreen({ id: 'rosca', layout: 'modal', component: RoscaScreen });

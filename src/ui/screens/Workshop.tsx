/**
 * Taller de Castor (`workshop`, full): what the builder does for "Mi casita".
 *   Estilos        today's wallpapers and floors for the house (`styleStock`: four a day) and fences and
 *                  grounds for the garden (`gardenStyleStock`); the ones of a shop tier that just
 *                  opened wear a "Nuevo" ribbon. A card opens its sheet → `buy` → "¡Es tuyo!" and
 *                  "Ponerlo ahora" (`setRoomStyle`). Each one is owned once.
 *   Ampliar        "Ampliar mi casita" (`room.expansion`): the player's own house now and the next one
 *                  side by side (same scale), what it takes (level, pearls) with a tick or what is
 *                  still missing, one big button → confirm → `expandRoom` → confetti and "Ir a mi
 *                  casita". Under it, the five houses it can become, up to the mansion.
 * Castor hosts with a short line that changes with the tab and with what just happened.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { HOUSE_NAMES, houseStage } from '../../core/home';
import { gardenStyleStock, houses, room as roomInfo, styleStock, type ShopEntry } from '../../core/selectors';
import type { HomePlace } from '../../core/types';
import { islandLayout } from '../../data/islands';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Chip, ConfirmDialog, EmptyState, Icon, Panel, Sheet, Tabs, confetti, cx, formatNumber } from '../kit';
import { Host, ItemPic, Price, centerOf, plural, useOnce } from './shop/parts';
import './Workshop.css';

type TabId = 'styles' | 'expand';

type StyleKind = 'wall' | 'floor' | 'fence' | 'ground';
const KIND: Record<StyleKind, { label: string; about: string; place: HomePlace; slot: 'wall' | 'floor' }> = {
  wall: { label: 'Papel tapiz', about: 'Papel tapiz para las paredes de tu casita.', place: 'house', slot: 'wall' },
  floor: { label: 'Piso', about: 'Un piso nuevo para tu casita.', place: 'house', slot: 'floor' },
  fence: { label: 'Cerca', about: 'Una cerca nueva para tu jardín.', place: 'garden', slot: 'wall' },
  ground: { label: 'Suelo', about: 'Un suelo nuevo para todo tu jardín.', place: 'garden', slot: 'floor' },
};
const kindOf = (e: ShopEntry): (typeof KIND)[StyleKind] => KIND[(e.kind in KIND ? e.kind : 'wall') as StyleKind];

function WorkshopScreen({ props, close }: ScreenComponentProps<'workshop'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const inside = useSave((s, env) => (pid ? styleStock(s, env, pid) : []), [pid]);
  const outside = useSave((s, env) => (pid ? gardenStyleStock(s, env, pid) : []), [pid]);
  const garden = useSave((s, env) => (pid ? roomInfo(s, env, pid, 'garden') : null), [pid]);
  const info = useSave((s, env) => (pid ? roomInfo(s, env, pid) : null), [pid]);
  const [tab, setTab] = useState<TabId>(() => props.tab ?? (info?.expansion.can ? 'expand' : 'styles'));
  const [picked, setPicked] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  /** The size the room had before it grew in this visit (the card celebrates until the screen closes). */
  const [grewFrom, setGrewFrom] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const once = useOnce();

  if (!profile || !info) return null;
  const pearls = profile.wallet.pearls;
  const stock = [...inside, ...outside];
  const on = [info.wall, info.floor, garden?.wall, garden?.floor];
  const e = info.expansion;
  const entry = picked ? stock.find(x => x.item === picked) ?? null : null;
  const stage = houseStage(info.size);
  const allMine = stock.length > 0 && stock.every(x => x.owned > 0);

  const line = said ?? (tab === 'styles'
    ? 'Estilos para tu casita y para tu jardín. ¡Mañana traigo otros!'
    : e.next === null ? '¡Tu casita ya es grandísima! Me quedó muy bien, ¿verdad?'
    : e.can ? '¡Ya puedo hacer tu casita más grande! ¿Empezamos?'
    : !e.levelOk ? `Cuando llegues al nivel ${e.level}, le pongo más espacio a tu casita.`
    : 'Tú juntas las perlas y yo pongo los ladrillos.');

  const switchTab = (t: TabId): void => { setTab(t); setSaid(null); };

  const grow = once((): void => {
    setAsk(false);
    const before = info.size;
    const r = app.ok(app.actions.expandRoom());
    if (!r) return;
    app.audio.sfx('levelUp');
    confetti({ origin: centerOf(card.current), count: 120 });
    setGrewFrom(before);
    setSaid('¡Listo! Mira cuánto espacio nuevo tienes.');
  });

  const goHome = (): void => { app.ui.home(); app.ui.open('room', { edit: true }); };

  return (
    <Panel
      title="Taller de Castor"
      icon="home"
      iconTone="peach"
      onClose={close}
      class="s-wk"
      headerExtra={<Chip icon="pearl" value={pearls} label="Perlas" size="sm" fxTarget="pearl" />}
      tabs={
        <Tabs
          items={[
            { id: 'styles', label: 'Estilos', icon: 'paint' },
            { id: 'expand', label: 'Ampliar', icon: 'home', count: e.can ? 1 : undefined },
          ]}
          value={tab}
          onChange={switchTab}
          label="Taller de Castor"
          tone="peach"
          idBase="s-wk"
        />
      }
    >
      <Host npc="castor" text={line} />
      <div role="tabpanel" id={`s-wk-panel-${tab}`} aria-labelledby={`s-wk-tab-${tab}`} class="s-wk__panel">
        {tab === 'styles' ? (
          stock.length ? (
            <>
              {[{ list: inside, icon: 'home' as const, title: 'Para tu casita' }, { list: outside, icon: 'flower' as const, title: 'Para tu jardín' }].map((sec, k) => sec.list.length > 0 && (
                <section class="s-wk__sec" key={sec.title} data-section={k ? 'garden' : 'house'}>
                  <h3 class="s-wk__sec-h"><Icon name={sec.icon} size={28} />{sec.title}</h3>
                  <div class="s-wk__grid">
                    {sec.list.map((x, i) => <StyleCard key={x.item} e={x} pearls={pearls} index={i + k * inside.length} onPick={() => setPicked(x.item)} />)}
                  </div>
                </section>
              ))}
              <p class="s-wk__note">
                <Icon name={allMine ? 'trophy' : 'paint'} size={24} />
                {allMine ? '¡Ya tienes todo lo de hoy! Mañana llegan otros.' : 'Lo que compras lo encuentras en Decorar, Estilo: en tu casita o en tu jardín.'}
              </p>
            </>
          ) : (
            <EmptyState icon="paint" title="Castor está mezclando pintura" text="Vuelve mañana: siempre hay papel tapiz y pisos nuevos." />
          )
        ) : (
          <div class={cx('s-wk__grow', e.can && 'is-ready', grewFrom !== null && 'is-done')} ref={card} data-grow={grewFrom !== null ? 'done' : e.next === null ? 'max' : e.can ? 'ready' : 'later'}>
            {grewFrom !== null ? (
              <>
                <div class="s-wk__sizes">
                  <House stage={stage} big pop />
                </div>
                <h3 class="s-wk__h">¡Tu casita creció!</h3>
                <p class="s-wk__text">Ahora es una <b>{info.house}</b> de {info.size}×{info.size}. Tus muebles siguen en su lugar y tu jardín también creció.</p>
                <Button variant="good" size="lg" icon="home" onClick={goHome}>Ir a mi casita</Button>
              </>
            ) : e.next === null ? (
              <>
                <div class="s-wk__sizes"><House stage={stage} big pop /></div>
                <h3 class="s-wk__h">¡Tu casita ya es una {info.house}!</h3>
                <p class="s-wk__text">Mide {info.size}×{info.size}: es la más grande. ¡Llénala de cosas bonitas!</p>
                <Button variant="secondary" size="lg" icon="home" onClick={goHome}>Ir a mi casita</Button>
              </>
            ) : (
              <>
                <div class="s-wk__sizes">
                  <House stage={stage} frame={stage + 1} name={info.house} />
                  <Icon name="next" size={34} class="s-wk__arrow" />
                  <House stage={stage + 1} name={e.name ?? ''} next />
                </div>
                <h3 class="s-wk__h">Ampliar mi casita</h3>
                <p class="s-wk__text">Castor la convierte en una <b>{e.name}</b> de {e.next}×{e.next}: crece por dentro y por fuera, y tu jardín también.</p>
                <ul class="s-wk__needs">
                  <Need ok={e.levelOk} icon="xp" text={`Nivel ${e.level}`}
                    missing={`Te ${e.level - profile.level === 1 ? 'falta' : 'faltan'} ${plural(Math.max(1, e.level - profile.level), 'nivel', 'niveles')}`} />
                  <Need ok={e.canAfford} icon="pearl" text={`${formatNumber(e.pearls)} perlas`}
                    missing={`Te faltan ${formatNumber(Math.max(0, e.pearls - pearls))}`} />
                </ul>
                <Button variant="good" size="lg" icon="home" disabled={!e.can} onClick={() => setAsk(true)}>
                  {e.can ? 'Ampliar mi casita' : !e.levelOk ? `Desde el nivel ${e.level}` : 'Sigue juntando perlas'}
                </Button>
              </>
            )}
            <Ladder stage={stage} />
          </div>
        )}
      </div>

      <StyleSheet entry={entry} on={!!entry && on.includes(entry.item)} pearls={pearls} onSaid={setSaid} onClose={() => setPicked(null)} />
      <ConfirmDialog
        open={ask}
        title="¿Ampliar tu casita?"
        icon="home"
        iconTone="peach"
        message={<span class="s-wk__confirm">Castor la convierte en una {e.name ?? info.house} de {e.next ?? info.size}×{e.next ?? info.size} por <b><Icon name="pearl" size={24} />{formatNumber(e.pearls)}</b>. Tus muebles se quedan en su lugar.</span>}
        confirmLabel="¡Sí, ampliar!"
        confirmIcon="check"
        confirmVariant="good"
        cancelLabel="Todavía no"
        onConfirm={grow}
        onCancel={() => setAsk(false)}
      />
    </Panel>
  );
}

/** The player's own house on the island (its roof, its door), as it looks at a stage. */
function useMyHouse(stage: number, frame: number | undefined, size: number): string | undefined {
  const pid = useProfileId();
  const mine = useSave((s, env) => (pid ? houses(s, env, pid).find(h => h.mine) ?? null : null), [pid]);
  const spots = islandLayout('shimu')?.spots.filter(s => s.service === 'home') ?? [];
  const spot = mine ? spots[mine.lot] : undefined;
  const lot = islandLayout('shimu')?.props.find(q => q.id === (spot?.prop ?? spot?.id))?.params ?? {};
  return useThumb(mine?.roof ? {
    kind: 'house', stage, roof: mine.roof, size, variant: Number(lot.variant ?? 0),
    ...(lot.door ? { door: String(lot.door) } : {}), ...(frame !== undefined ? { frame } : {}),
  } : null);
}

/** One house. `frame`: drawn at the scale of that stage, so the house now and the next one compare. */
function House({ stage, frame, name, next, big, pop }: { stage: number; frame?: number; name?: string; next?: boolean; big?: boolean; pop?: boolean }) {
  const src = useMyHouse(stage, frame, 200);
  return (
    <span class={cx('s-wk__house', next && 'is-next', big && 'is-big', pop && 'is-pop')}>
      <span class="s-wk__house-pic" aria-hidden="true">{src && <img src={src} alt="" draggable={false} />}</span>
      {name && <b>{name}</b>}
    </span>
  );
}

/** The five houses, from the casita to the mansion: where it is now and how far it can go. */
function Ladder({ stage }: { stage: number }) {
  return (
    <ol class="s-wk__ladder" aria-label="Así puede crecer tu casita">
      {HOUSE_NAMES.map((name, i) => <Rung key={name} name={name} i={i} stage={stage} />)}
    </ol>
  );
}
function Rung({ name, i, stage }: { name: string; i: number; stage: number }) {
  const src = useMyHouse(i, HOUSE_NAMES.length - 1, 96);
  return (
    <li class={cx('s-wk__rung', i === stage && 'is-now', i < stage && 'is-past')} aria-current={i === stage ? 'step' : undefined}>
      <span class="s-wk__rung-pic" aria-hidden="true">{src && <img src={src} alt="" draggable={false} />}</span>
      <span>{name}</span>
    </li>
  );
}

function Need({ ok, icon, text, missing }: { ok: boolean; icon: 'xp' | 'pearl'; text: string; missing: string }) {
  return (
    <li class={cx('s-wk__need', ok && 'is-ok')}>
      <span class="s-wk__need-mark" aria-hidden="true"><Icon name={ok ? 'check' : 'lock'} size={22} mono={ok} /></span>
      <Icon name={icon} size={26} />
      <span class="s-wk__need-text">{text}</span>
      <span class="s-wk__need-state">{ok ? '¡Listo!' : missing}</span>
    </li>
  );
}

function StyleCard({ e, pearls, index, onPick }: { e: ShopEntry; pearls: number; index: number; onPick: () => void }) {
  const owned = e.owned > 0;
  const short = Math.max(0, e.price - pearls);
  const kind = kindOf(e);
  return (
    <button
      type="button"
      class={cx('s-wk__card', owned && 'is-owned', !owned && short > 0 && 'is-short', e.newTier && 'is-new')}
      style={{ animationDelay: `${Math.min(index, 10) * 45}ms` }}
      onClick={onPick}
      data-item={e.item}
      aria-label={`${e.name}, ${kind.label}, ${owned ? 'ya es tuyo' : `${e.price} perlas${short ? `, te faltan ${short}` : ''}`}${e.newTier ? ', nuevo' : ''}`}
    >
      {e.newTier && <span class="s-wk__new">Nuevo</span>}
      <span class="s-wk__kind">{kind.label}</span>
      <ItemPic item={e.item} size={112} tone="peach" class="s-wk__pic" />
      <span class="s-wk__name">{e.name}</span>
      {owned ? (
        <span class="s-wk__tag is-owned"><Icon name="check" size={20} mono />¡Ya es tuyo!</span>
      ) : short > 0 ? (
        <span class="s-wk__tag is-short"><Icon name="lock" size={20} />Te faltan {formatNumber(short)}</span>
      ) : (
        <span class="s-wk__tag"><Price value={e.price} size={24} /></span>
      )}
    </button>
  );
}

function StyleSheet({ entry, on: isOn, pearls, onSaid, onClose }: {
  entry: ShopEntry | null; on: boolean; pearls: number; onSaid: (line: string) => void; onClose: () => void;
}) {
  const app = useApp();
  const held = useRef<ShopEntry | null>(null);
  if (entry) held.current = entry; // keep the content while the sheet closes
  const e = held.current;
  const [bought, setBought] = useState(false);
  const pic = useRef<HTMLDivElement>(null);
  const wasOn = useRef(false);
  const once = useOnce();
  useEffect(() => { if (entry) setBought(false); }, [entry?.item]);
  if (!e) return null;
  const kind = kindOf(e);
  const home = kind.place === 'garden' ? 'tu jardín' : 'tu casita';
  const owned = e.owned > 0;
  const on = entry ? isOn : wasOn.current;
  wasOn.current = on;
  const short = Math.max(0, e.price - pearls);

  const buy = once((): void => {
    if (!app.ok(app.actions.buy(e.item, 1))) return;
    app.audio.sfx('buy');
    confetti({ origin: centerOf(pic.current), count: 60 });
    setBought(true);
    onSaid('¡Buena elección! Va a quedar muy bonito.');
  });
  const put = once((): void => {
    if (!app.ok(app.actions.setRoomStyle(kind.slot === 'wall' ? { wall: e.item } : { floor: e.item }, kind.place))) return;
    app.audio.sfx('equip');
    onSaid(`¡Ya está puesto! Ve a ${home} a verlo.`);
  });

  const footer = owned ? (
    on ? (
      <Button variant="secondary" size="lg" block icon="check" onClick={onClose}>¡Ya está puesto!</Button>
    ) : (
      <div class="s-wk__foot">
        <Button variant="good" size="lg" icon="paint" onClick={put} block data-autofocus="">Ponerlo ahora</Button>
        <Button variant="secondary" size="lg" onClick={onClose} block>Seguir viendo</Button>
      </div>
    )
  ) : (
    <Button variant="good" size="lg" block icon="pearl" onClick={buy} disabled={short > 0} data-autofocus="">
      {short > 0 ? `Te faltan ${formatNumber(short)}` : `Comprar por ${formatNumber(e.price)}`}
    </Button>
  );

  return (
    <Sheet open={!!entry} onClose={onClose} title={e.name} icon="paint" iconTone="peach" size="sm" class="s-wk__sheet" footer={footer}>
      <div class="s-wk__detail">
        <div ref={pic}><ItemPic item={e.item} size={176} tone="peach" class={cx('s-wk__pic', bought && 's-wk__got')} /></div>
        {bought ? (
          <p class="s-wk__yay"><Icon name="sparkle" size={30} />¡Es tuyo!</p>
        ) : (
          <p class="s-wk__facts">
            <span class="s-wk__pill"><Icon name="paint" size={22} />{kind.label}</span>
            {owned ? <span class="s-wk__pill is-owned"><Icon name="check" size={22} mono />Ya es tuyo</span> : <span class="s-wk__pill"><Price value={e.price} size={22} /></span>}
          </p>
        )}
        <p class="s-wk__about">{on ? `Ya está puesto en ${home}.` : owned ? `Ponlo ahora o cámbialo cuando quieras en ${home}: Decorar, Estilo.` : kind.about}</p>
      </div>
    </Sheet>
  );
}

defineScreen({ id: 'workshop', layout: 'full', component: WorkshopScreen });

/**
 * Álbum (`album`, full): what the kid has found and collected.
 *   Hallazgos    every find by kind; found ones with picture, Spanish name and the English word
 *                (tap = hear it), missing ones as silhouettes with the island where they live;
 *                the last two draw their own: Constelaciones (Gran Telescopio) and Gemas (./album/GemsSection.tsx)
 *   Fotos        the photos of the Modo foto kept on this device (./album/PhotosTab.tsx)
 *   Colecciones  sets of 4 outfit pieces; a complete set is claimed once (`claimCollection`)
 *   Estampas     the milestone stickers, earned ones shiny, the rest with how to earn them
 *   Secretos     only once something was found (./album/SecretsTab.tsx)
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { album as albumOf, collections as collectionsOf, secretBook, type CollectionInfo } from '../../core/selectors';
import type { IslandId, Reward } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Chip, EmptyState, Icon, Panel, ProgressBar, Tabs, confetti, cx, formatNumber, rewardBurst, toast, uiSound, type IconName, type TabItem } from '../kit';
import { ThingTile } from './bag/things';
import { ConstellationArt } from './telescope/ConstellationArt';
import { GemsSection } from './album/GemsSection';
import { SecretsTab } from './album/SecretsTab';
import { PhotosCount, PhotosTab } from './album/PhotosTab';
import { PassportDoor } from './passport/Door';
import './Album.css';

type Tab = 'finds' | 'photos' | 'collections' | 'stickers' | 'secrets';

const TAGS: Record<string, { name: string; icon: IconName; tone: string }> = {
  concha: { name: 'Conchas', icon: 'shell', tone: 'peach' },
  bicho: { name: 'Bichitos', icon: 'bug', tone: 'leaf' },
  pez: { name: 'Pesca', icon: 'fish', tone: 'sky' },
  fruta: { name: 'Frutas', icon: 'fruit', tone: 'coral' },
  flor: { name: 'Flores', icon: 'flower', tone: 'berry' },
  tesoro: { name: 'Tesoros', icon: 'trophy', tone: 'honey' },
  constelacion: { name: 'Constelaciones', icon: 'telescope', tone: 'lilac' },
};

function islandNames(app: ReturnType<typeof useApp>, ids: IslandId[]): string {
  const names = ids.map(id => app.game.data.islands.find(i => i.id === id)?.name).filter(Boolean) as string[];
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

function islandList(app: ReturnType<typeof useApp>, ids: IslandId[]): string[] {
  return ids.map(id => app.game.data.islands.find(i => i.id === id)?.name).filter(Boolean) as string[];
}

/* ── Hallazgos ─────────────────────────────────────────────────────────── */

function FindCard({ item, name, english, found, islands, index }: { item: string; name: string; english?: string; found: number; islands: IslandId[]; index: number }) {
  const app = useApp();
  const [hop, setHop] = useState(0);
  const delay = { animationDelay: `${Math.min(index, 14) * 25}ms` };
  // a constellation: its drawing on a night tile, never a 3D thumbnail
  const sky = app.game.data.items[item]?.find?.tag === 'constelacion' ? (app.game.data.constellations ?? []).find(c => c.item === item) : undefined;
  if (sky && !found) {
    return (
      <div class="s-album__find is-missing" style={delay} aria-label="Por descubrir con el Gran Telescopio">
        <span class="s-album__find-tile"><ConstellationArt unknown size={88} /></span>
        <span class="s-album__find-name">???</span>
        <span class="s-album__find-where"><Icon name="telescope" size={18} /><span class="s-album__where-list"><span>Gran Telescopio</span></span></span>
      </div>
    );
  }
  if (sky) {
    const sayIt = (): void => { uiSound('tap'); setHop(h => h + 1); app.say(sky.english, 'en'); };
    return (
      <button type="button" class="s-album__find" style={delay} onClick={sayIt} aria-label={`${name}. En inglés: ${sky.english}. Escuchar`}>
        <span class={cx('s-album__find-tile', hop > 0 && 'is-hop')} key={hop}><ConstellationArt c={sky} size={88} /></span>
        <span class="s-album__find-name">{name}</span>
        <span class="s-album__find-en" lang="en"><Icon name="speaker" size={18} mono />{sky.english}</span>
      </button>
    );
  }
  if (!found) {
    return (
      <div class="s-album__find is-missing" style={delay} aria-label={`Por encontrar. Vive en ${islandNames(app, islands)}`}>
        <ThingTile item={item} size="md" silhouette label="Por encontrar" />
        <span class="s-album__find-name">???</span>
        <span class="s-album__find-where">
          <Icon name="pin" size={18} />
          <span class="s-album__where-list">{islandList(app, islands).map(n => <span key={n}>{n}</span>)}</span>
        </span>
      </div>
    );
  }
  const say = (): void => { uiSound('tap'); setHop(h => h + 1); if (english) app.say(english, 'en'); };
  return (
    <button type="button" class="s-album__find" style={delay} onClick={say} aria-label={english ? `${name}. En inglés: ${english}. Escuchar` : name}>
      <span class={cx('s-album__find-tile', hop > 0 && 'is-hop')} key={hop}><ThingTile item={item} size="md" count={found > 1 ? found : undefined} /></span>
      <span class={cx('s-album__find-name', name.split(/\s+/).some(w => w.length >= 11) && 'is-long')}>{name}</span>
      {english && (
        <span class={cx('s-album__find-en', longWord(english) && 'is-long')} lang="en"><Icon name="speaker" size={longWord(english) ? 16 : 18} mono />{english}</span>
      )}
    </button>
  );
}

/** A single word too long for the chip at its usual size ("parrotfish"): it gets the compact chip. Two words wrap instead. */
const longWord = (english: string): boolean => english.split(/\s+/).some(w => w.length >= 9);

function FindsTab({ section }: { section?: string }) {
  const pid = useProfileId();
  const data = useSave((s, env) => albumOf(s, env, pid ?? ''), [pid]);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!section) return;
    // scroll only the panel's own body (scrollIntoView would also move the frame around it); again
    // once the frame's entrance has settled
    const go = (): void => {
      const el = root.current?.querySelector(`[data-tag="${section}"]`) as HTMLElement | null;
      const body = el?.closest('.k-panel__body') as HTMLElement | null;
      if (el && body) body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
    };
    const timers = [0, 120, 450].map(ms => setTimeout(go, ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <div class="s-album__finds" ref={root}>
      {data.found === 0 && (
        <p class="s-album__lead"><Icon name="search" size={28} /><span>Recoge cosas en la isla y aquí aparecerán, con su nombre en inglés.</span></p>
      )}
      {data.sections.map(sec => {
        const tag = TAGS[sec.tag] ?? { name: sec.tag, icon: 'sparkle' as IconName, tone: 'paper' };
        return (
          <section key={sec.tag} class="s-album__sec" aria-label={tag.name} data-tag={sec.tag}>
            <header class="s-album__sec-head">
              <span class={cx('s-album__sec-icon', `tone-${tag.tone}`)}><Icon name={tag.icon} size={30} /></span>
              <h3 class="s-album__sec-title">{tag.name}</h3>
              <ProgressBar value={sec.found} max={sec.total} tone="sky" size="sm" class="s-album__sec-bar" ariaLabel={`${tag.name}: ${sec.found} de ${sec.total}`} />
              <span class="s-album__sec-count">{sec.found}/{sec.total}</span>
            </header>
            <div class="s-album__grid">
              {sec.entries.map((e, i) => <FindCard key={e.item} index={i} {...e} />)}
            </div>
          </section>
        );
      })}
      <GemsSection />
    </div>
  );
}

/* ── Colecciones ───────────────────────────────────────────────────────── */

function RewardLine({ r }: { r: Reward }) {
  const items = useApp().game.data.items;
  const parts: { icon: IconName; text: string }[] = [];
  if (r.pearls) parts.push({ icon: 'pearl', text: formatNumber(r.pearls) });
  if (r.stars) parts.push({ icon: 'star', text: formatNumber(r.stars) });
  for (const b of r.boxes ?? []) parts.push({ icon: b === 'big' ? 'boxBig' : b === 'medium' ? 'boxMedium' : 'boxSmall', text: b === 'big' ? 'Cajota' : b === 'medium' ? 'Caja' : 'Cajita' });
  for (const g of r.items ?? []) parts.push({ icon: 'gift', text: items[g.item]?.name ?? '' });
  return (
    <span class="s-album__prize">
      {parts.map(p => <span key={p.icon + p.text} class="s-album__prize-part"><Icon name={p.icon} size={24} />{p.text}</span>)}
    </span>
  );
}

function CollectionCard({ c, index }: { c: CollectionInfo; index: number }) {
  const app = useApp();
  const btn = useRef<HTMLDivElement>(null);
  const claim = (): void => {
    const got = app.ok(app.actions.claimCollection(c.id));
    if (!got) return;
    const from = btn.current ?? undefined;
    if (got.pearls && from) rewardBurst({ from, to: 'pearl', icon: 'pearl', amount: got.pearls });
    if (got.stars && from) rewardBurst({ from, to: 'star', icon: 'star', amount: got.stars });
    if (got.boxes?.length) toast({ text: got.boxes.length === 1 ? '¡Ganaste una caja! Está en tu Mochila.' : `¡Ganaste ${got.boxes.length} cajas! Están en tu Mochila.`, icon: 'gift', tone: 'berry', id: 'col-box', duration: 3000 });
    if (got.items?.length) toast({ text: `¡Ganaste: ${got.items.map(g => app.game.data.items[g.item]?.name).join(', ')}! Está en tu Mochila.`, icon: 'gift', tone: 'berry', id: 'col-item', duration: 3000 });
    confetti({ count: 90 });
  };
  return (
    <article class={cx('s-album__col', c.claimable && 'is-ready', c.claimed && 'is-claimed')} style={{ animationDelay: `${Math.min(index, 10) * 45}ms` }} aria-label={c.name}>
      <header class="s-album__col-head">
        <h3 class="s-album__col-name">{c.name}</h3>
        {c.claimed
          ? <span class="s-album__col-stamp"><Icon name="check" size={20} mono />¡Completa!</span>
          : <span class="s-album__col-count">{c.owned}/{c.total}</span>}
      </header>
      <div class="s-album__col-pieces">
        {c.pieces.map(p => (
          <ThingTile key={p.item} item={p.item} size="sm" silhouette={!p.owned} owned={p.owned && !c.claimed} label={p.owned ? (app.game.data.items[p.item]?.name ?? p.item) : 'Te falta esta'} />
        ))}
      </div>
      {c.id === 'col_room_capitan' && !c.complete && <p class="s-album__col-label">Salen en los Mapas del tesoro, con el Capitán Brisa.</p>}
      {c.id === 'col_laguna' && !c.complete && <p class="s-album__col-label">Están por toda Laguna Cristal. Si vendes una, igual cuenta.</p>}
      <footer class="s-album__col-foot" ref={btn}>
        {c.claimable ? (
          <Button variant="good" icon="gift" onClick={claim} class="s-album__claim">¡Reclamar premio!</Button>
        ) : c.claimed ? (
          <span class="s-album__col-done">Premio recogido</span>
        ) : (
          <><span class="s-album__col-label">Premio:</span><RewardLine r={c.bonus} /></>
        )}
      </footer>
    </article>
  );
}

function CollectionsTab() {
  const pid = useProfileId();
  const list = useSave((s, env) => (pid ? collectionsOf(s, env, pid) : []), [pid]);
  const done = list.filter(c => c.complete).length;
  return (
    <div class="s-album__cols-wrap">
      <p class="s-album__lead"><Icon name="outfits" size={28} /><span>Junta todas las piezas de una colección y gana un premio. Salen en cajas, en las tiendas y al jugar.</span></p>
      {done > 0 && <p class="s-album__cols-done"><Icon name="trophy" size={24} />Completas: {done} de {list.length}</p>}
      <div class="s-album__cols">
        {list.map((c, i) => <CollectionCard key={c.id} c={c} index={i} />)}
      </div>
    </div>
  );
}

/* ── Estampas ──────────────────────────────────────────────────────────── */

function StickerSlot({ id, how, owned, index }: { id: string; how: string; owned: boolean; index: number }) {
  const app = useApp();
  const def = app.game.data.items[id];
  const thumb = useThumb(owned ? { kind: 'item', item: id, size: 112 } : null);
  return (
    <div class={cx('s-album__st', owned ? 'is-owned' : 'is-missing')} style={{ animationDelay: `${index * 50}ms`, '--tilt': `${(index % 3 - 1) * 3}deg` } as Record<string, string>}>
      <span class="s-album__st-pic">
        {owned ? (thumb ? <img src={thumb} alt="" draggable={false} /> : <span class="t-thumb-wait" />) : <span class="s-album__st-q" aria-hidden="true">?</span>}
        {owned && <span class="u-sparkle s-album__st-spark" aria-hidden="true" />}
      </span>
      <span class="s-album__st-name">{owned ? (def?.name.replace(/^Calcomanía /, '') ?? id) : '¿Cuál será?'}</span>
      <span class="s-album__st-how">{owned ? def?.desc : how}</span>
    </div>
  );
}

function StickersTab() {
  const app = useApp();
  const profile = useProfile();
  const owned = new Set(profile?.album.stickers ?? []);
  const entries = Object.entries(app.game.data.stickers).map(([key, id]) => {
    let how = 'Sigue jugando para ganarla.';
    if (key === 'streak14') how = 'Juega 14 días seguidos.';
    else if (key === 'faro') how = 'Enciendan juntos el Faro de Estrellas.';
    else if (key === 'fotos') how = 'Guarda 20 fotos en tu Álbum.';
    else if (key.startsWith('friend:')) {
      const npc = app.game.data.npcs[key.slice(7)];
      how = `Llega a 5 corazones con ${npc?.name ?? 'un amigo'}.`;
    }
    return { key, id, how, owned: owned.has(id) };
  }).sort((a, b) => Number(b.owned) - Number(a.owned));
  const count = entries.filter(e => e.owned).length;
  return (
    <div class="s-album__stickers-wrap">
      <PassportDoor class="s-album__passport" />
      {count === 0
        ? <EmptyState icon="sparkle" title="Aún no tienes estampas" text="Se ganan con tu racha, con el Faro y con tus mejores amigos." class="s-album__st-empty" />
        : <p class="s-album__lead"><Icon name="sparkle" size={28} /><span>¡Tienes {count} de {entries.length} estampas!</span></p>}
      <div class="s-album__stickers">
        {entries.map((e, i) => <StickerSlot key={e.key} id={e.id} how={e.how} owned={e.owned} index={i} />)}
      </div>
    </div>
  );
}

/* ── screen ────────────────────────────────────────────────────────────── */

function AlbumScreen({ props, close }: ScreenComponentProps<'album'>) {
  const pid = useProfileId();
  const profile = useProfile();
  const [tab, setTab] = useState<Tab>(props.tab ?? 'finds');
  const summary = useSave((s, env) => {
    if (!pid) return { found: 0, total: 0, claimable: 0 };
    const a = albumOf(s, env, pid);
    return { found: a.found, total: a.total, claimable: collectionsOf(s, env, pid).filter(c => c.claimable).length };
  }, [pid]);
  const secrets = useSave((s, env) => !!pid && !!secretBook(s, env, pid)?.open, [pid]); // until then nothing says that they exist
  const tabs: TabItem<Tab>[] = [
    { id: 'finds', label: 'Hallazgos', icon: 'shell' },
    { id: 'photos', label: 'Fotos', icon: 'camera' },
    { id: 'collections', label: 'Colecciones', icon: 'outfits', count: summary.claimable || undefined },
    { id: 'stickers', label: 'Estampas', icon: 'sparkle' },
    ...(secrets ? [{ id: 'secrets' as const, label: 'Secretos', icon: 'eye' as const }] : []),
  ];
  return (
    <Panel
      title="Álbum"
      icon="book"
      iconTone="sky"
      onClose={close}
      class="s-album"
      tabs={<Tabs items={tabs} value={tab} onChange={setTab} label="Partes del álbum" tone="sky" idBase="s-album" class={cx('t-tabs-fit t-tabs-fit--many s-album__four', secrets && 's-album__five')} />}
      headerExtra={tab === 'photos' ? <PhotosCount /> : tab === 'collections'
        ? <Chip icon="pearl" value={profile?.wallet.pearls ?? 0} label="Perlas" fxTarget="pearl" size="sm" />
        : <span class="s-album__total" aria-label={`Encontraste ${summary.found} de ${summary.total}`}><Icon name="book" size={22} />{summary.found}/{summary.total}</span>}
    >
      <div role="tabpanel" id={`s-album-panel-${tab}`} aria-labelledby={`s-album-tab-${tab}`} class="s-album__panel" key={tab}>
        {tab === 'finds' && <FindsTab section={props.section} />}
        {tab === 'photos' && <PhotosTab />}
        {tab === 'collections' && <CollectionsTab />}
        {tab === 'stickers' && <StickersTab />}
        {tab === 'secrets' && <SecretsTab />}
      </div>
    </Panel>
  );
}

defineScreen({ id: 'album', layout: 'full', ownsRewards: true, component: AlbumScreen });


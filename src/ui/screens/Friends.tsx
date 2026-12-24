/**
 * Amigos (`friends`, full): every island friend with picture, role, hearts and the gifts they love
 * (once discovered). Friends not met yet are "?" cards that say where to find them.
 */
import { friendList, type FriendInfo } from '../../core/selectors';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { AvatarFrame, Hearts, Icon, ItemTile, Panel, cx, type Tone } from '../kit';
import { PassportDoor } from './passport/Door';
import './Friends.css';

const TONES: Tone[] = ['berry', 'sky', 'leaf', 'honey', 'lilac', 'peach', 'coral'];

function FriendsScreen({ close }: ScreenComponentProps<'friends'>) {
  const pid = useProfileId();
  const list = useSave((s, env) => (pid ? friendList(s, env, pid) : []), [pid]);
  const met = list.filter(f => f.met);
  const unmet = list.filter(f => !f.met);
  return (
    <Panel
      title="Amigos"
      icon="heart"
      iconTone="berry"
      onClose={close}
      class="s-friends"
      headerExtra={<span class="s-friends__count" aria-label={`Conoces a ${met.length} de ${list.length}`}><Icon name="hug" size={26} />{met.length}/{list.length}</span>}
    >
      {!met.length && (
        <p class="s-friends__intro"><Icon name="hand" size={30} /><span>¡Ve a saludar a quien veas en la isla! Así se hacen amigos.</span></p>
      )}
      {met.length > 0 && <PassportDoor />}
      {met.length > 0 && (
        <section class="s-friends__section" aria-label="Tus amigos">
          <div class="s-friends__grid">
            {met.map((f, i) => <FriendCard key={f.npc} f={f} index={i} />)}
          </div>
        </section>
      )}
      {unmet.length > 0 && (
        <section class="s-friends__section" aria-label="Amigos por conocer">
          {met.length > 0 && <h3 class="s-friends__head"><Icon name="sparkle" size={24} />Por conocer</h3>}
          <div class="s-friends__grid is-unknown">
            {unmet.map((f, i) => <UnknownCard key={f.npc} f={f} index={met.length + i} />)}
          </div>
        </section>
      )}
    </Panel>
  );
}

function FriendCard({ f, index }: { f: FriendInfo; index: number }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'npc', npc: f.npc, size: 192 });
  const tone = TONES[index % TONES.length];
  const value = f.progress.max ? 5 : f.hearts + f.progress.pct;
  const islandName = app.game.data.islands.find(i => i.id === f.island)?.name;
  const total = app.game.data.npcs[f.npc]?.loves.length ?? 0;
  const hidden = Math.max(0, total - f.knownLoves.length);
  // one line about today: the gift is the best news, then saying hello, then "done"
  const today = f.canGift
    ? <span class="s-friends__today is-gift"><Icon name="gift" size={20} />¡Regálale algo!</span>
    : f.talkedToday
      ? <span class="s-friends__today is-done"><Icon name="check" size={20} mono />Ya platicaron hoy</span>
      : <span class="s-friends__today is-todo"><Icon name="hand" size={20} />Ve a saludar</span>;
  return (
    <article class={cx('s-friends__card', `tone-${tone}`)} style={{ animationDelay: `${Math.min(index, 10) * 50}ms` }} aria-label={f.name}>
      <button type="button" class="s-friends__pic" onClick={() => app.say(f.name)} aria-label={`${f.name}. Escuchar su nombre`}>
        <AvatarFrame src={thumb} size={84} tone={tone} />
      </button>
      <div class="s-friends__info">
        <h3 class="s-friends__name">{f.name}</h3>
        <p class="s-friends__role">{f.role}{islandName && f.island !== 'shimu' ? ` · ${islandName}` : ''}</p>
        <Hearts value={value} size={26} label={`Amistad con ${f.name}`} class="s-friends__hearts" />
        {today}
      </div>
      <div class="s-friends__foot">
        <ul class="s-friends__loves" aria-label={`Le encanta a ${f.name}`}>
          <li class="s-friends__loves-title"><Icon name="heart" size={24} /><span>Le encanta</span></li>
          {f.knownLoves.map(item => <LoveTile key={item} item={item} />)}
          {Array.from({ length: hidden }, (_, i) => (
            <li key={`?${i}`} class="s-friends__guess" aria-label="Aún no lo sabes"><span aria-hidden="true">?</span></li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function LoveTile({ item }: { item: string }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'item', item, size: 96 });
  const def = app.game.data.items[item];
  return (
    <li class="s-friends__love">
      <ItemTile thumb={thumb ?? <span />} label={def?.name ?? item} rarity={(def?.rarity ?? 1) as 1 | 2 | 3 | 4} size="sm" class="s-friends__love-tile" />
      <span>{def?.name ?? ''}</span>
    </li>
  );
}

function UnknownCard({ f, index }: { f: FriendInfo; index: number }) {
  const app = useApp();
  const islandName = app.game.data.islands.find(i => i.id === f.island)?.name ?? '';
  return (
    <article class="s-friends__card is-unknown" style={{ animationDelay: `${Math.min(index, 10) * 50}ms` }} aria-label="Amigo por conocer">
      <span class="s-friends__mystery" aria-hidden="true">?</span>
      <div class="s-friends__info">
        <h3 class="s-friends__name">¿Quién será?</h3>
        <p class="s-friends__role">{f.role}</p>
        <p class={cx('s-friends__where', !f.reachable && 'is-far')}>
          <Icon name={f.reachable ? 'pin' : 'balloon'} size={22} />
          <span>{f.reachable ? `Está en ${islandName}. ¡Búscale!` : `Vive en ${islandName}. ¡A volar!`}</span>
        </p>
      </div>
    </article>
  );
}

defineScreen({ id: 'friends', layout: 'full', component: FriendsScreen });

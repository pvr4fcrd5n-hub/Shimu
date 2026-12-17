/**
 * Amigos (`friends`, full): every island friend with picture, role, hearts and the gifts they love
 * (once discovered). Friends not met yet are "?" cards that say where to find them.
 */
import { friendList, type FriendInfo } from '../../core/selectors';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { AvatarFrame, Hearts, Icon, ItemTile, Panel, cx, type Tone } from '../kit';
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
      <div class="s-friends__grid">
        {met.map((f, i) => <FriendCard key={f.npc} f={f} index={i} />)}
        {unmet.map((f, i) => <UnknownCard key={f.npc} f={f} index={met.length + i} />)}
      </div>
    </Panel>
  );
}

function FriendCard({ f, index }: { f: FriendInfo; index: number }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'npc', npc: f.npc, size: 192 });
  const tone = TONES[index % TONES.length];
  const value = f.progress.max ? 5 : f.hearts + f.progress.pct;
  const islandName = app.game.data.islands.find(i => i.id === f.island)?.name;
  return (
    <article class={cx('s-friends__card', `tone-${tone}`)} style={{ animationDelay: `${Math.min(index, 10) * 50}ms` }} aria-label={f.name}>
      <button type="button" class="s-friends__pic" onClick={() => app.say(f.name)} aria-label={`${f.name}. Escuchar su nombre`}>
        <AvatarFrame src={thumb} size={92} tone={tone} />
      </button>
      <div class="s-friends__info">
        <h3 class="s-friends__name">{f.name}</h3>
        <p class="s-friends__role">{f.role}{islandName && f.island !== 'shimu' ? ` · ${islandName}` : ''}</p>
        <Hearts value={value} size={28} label={`Amistad con ${f.name}`} class="s-friends__hearts" />
        <ul class="s-friends__today">
          {f.talkedToday
            ? <li class="is-done"><Icon name="check" size={20} mono />Hoy ya platicaron</li>
            : <li class="is-todo"><Icon name="hand" size={20} />¡Ve a saludar!</li>}
          {f.canGift && <li class="is-gift"><Icon name="gift" size={20} />Puedes regalarle algo</li>}
        </ul>
      </div>
      <div class="s-friends__loves">
        <span class="s-friends__loves-title"><Icon name="heart" size={20} />Le encanta</span>
        {f.knownLoves.length ? (
          <ul class="s-friends__loves-list">
            {f.knownLoves.map(item => <LoveTile key={item} item={item} />)}
          </ul>
        ) : (
          <span class="s-friends__loves-none">Regálale cosas para descubrirlo.</span>
        )}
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
          {f.reachable ? `Vive en ${islandName}. ¡Búscale y saluda!` : `Vive en ${islandName}. Junta estrellas para volar ahí.`}
        </p>
      </div>
    </article>
  );
}

defineScreen({ id: 'friends', layout: 'full', component: FriendsScreen });

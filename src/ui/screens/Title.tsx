/**
 * Title (`title`, bare, world cinematic): the live island turns slowly behind. The Shimu logo with
 * Lumi on top, "¿Quién juega hoy?" and one big card per player at the bottom; the middle stays
 * clear so the island shows. "Nuevo jugador" while the family has room; a small "Zona de papás".
 */
import { profileList, type ProfileCard } from '../../core/selectors';
import { CONFIG } from '../../core/config';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useSave, useThumb } from '../app/context';
import { Button, Icon, IconButton, cx, uiSound, type Tone } from '../kit';
import { Logo } from '../hud/Logo';
import { Lumi } from '../hud/Lumi';
import './Title.css';

const TONES: Tone[] = ['berry', 'sky', 'leaf', 'honey'];

function PlayerCard({ p, tone, onPick, delay }: { p: ProfileCard; tone: Tone; onPick: () => void; delay: number }) {
  const thumb = useThumb({ kind: 'avatar', avatar: p.avatar, outfit: p.outfit, pose: 'bust', size: 256 });
  return (
    <button type="button" class={cx('t-card', `tone-${tone}`)} style={{ '--delay': `${delay}ms` } as Record<string, string>}
      onClick={onPick} aria-label={`Jugar como ${p.name}, nivel ${p.level}`}>
      <span class="t-card__pic" style={{ '--ring': p.avatar.accent } as Record<string, string>}>
        {thumb ? <img src={thumb} alt="" draggable={false} /> : <span class="t-card__initial">{p.name.slice(0, 1).toUpperCase()}</span>}
      </span>
      <span class={cx('t-card__name', p.name.length > 10 ? 't-card__name--xlong' : p.name.length > 7 && 't-card__name--long')}>{p.name}</span>
      <span class="t-card__lvl"><Icon name="xp" size={20} />Nivel {p.level}</span>
      {p.active && <span class="t-card__now u-washi">Jugando</span>}
    </button>
  );
}

function TitleScreen({ props, close }: ScreenComponentProps<'title'>) {
  const app = useApp();
  const players = useSave(save => profileList(save));
  const hasActive = useSave(save => !!save.activeProfile);
  const room = players.length < CONFIG.limits.maxProfiles;
  const canGoBack = props.reason === 'switch' && hasActive;

  const pick = (id: string): void => {
    if (!app.ok(app.actions.selectProfile(id))) return;
    uiSound('success');
    app.ui.home();
  };

  return (
    <div class={cx('t-screen', players.length === 0 && 't-screen--empty')}>
      {canGoBack && <IconButton icon="back" label="Volver al juego" hud class="t-back" onClick={close} />}
      <header class="t-top">
        <Logo />
      </header>

      <section class="t-bottom" aria-labelledby="t-who">
        {players.length > 0 ? (
          <>
            <h2 class="t-who" id="t-who">¿Quién juega hoy?</h2>
            <div class={cx('t-cards', `t-cards--n${Math.min(players.length, 4)}`)}>
              {players.map((p, i) => <PlayerCard key={p.id} p={p} tone={TONES[i % TONES.length]} delay={120 + i * 90} onPick={() => pick(p.id)} />)}
            </div>
          </>
        ) : (
          <div class="t-hello">
            <Lumi mood="cheer" size={74} />
            <h2 class="t-who" id="t-who">¡Hola! ¿Quién va a jugar?</h2>
          </div>
        )}
        <div class="t-actions">
          {room && (
            <Button variant={players.length ? 'secondary' : 'primary'} size={players.length ? 'md' : 'lg'} icon="plus" hud
              onClick={() => app.ui.open('creator', {})} class="t-new">
              {players.length ? 'Nuevo jugador' : 'Crear mi personaje'}
            </Button>
          )}
          <Button variant="secondary" size="sm" icon="parent" hud class="t-parent" onClick={() => app.ui.open('parent', {})}>
            Zona de papás
          </Button>
        </div>
      </section>
    </div>
  );
}

defineScreen({
  id: 'title',
  layout: 'bare',
  world: 'cinematic',
  // logo on top, cards at the bottom: frame the island in the band between them
  insets: (w, h) => (w < h ? { top: Math.round(h * 0.2), bottom: Math.round(h * 0.38) } : { top: Math.round(h * 0.22), bottom: Math.round(h * 0.4) }),
  component: TitleScreen,
});

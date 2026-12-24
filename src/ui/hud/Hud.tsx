/**
 * The HUD over the island (only while no screen is open):
 *   top-left   the player (bust + level) → menu; under it Mi mascota (the pet's face, or its egg)
 *              and the potion working now, with its minutes left; El cuaderno del Faro, with a ribbon
 *              that says what the story asks for now
 *   top-right  Perlas, Estrellas, Racha (2+ days), mail when there is something unread
 *   bottom     the next-step card with Lumi, the dock, the world action button
 *   floating   joystick, the English word bubble, the first-run "how to walk" hint
 */
import { useEffect, useState } from 'preact/hooks';
import { activePotion, hud, pet as petOf } from '../../core/selectors';
import { townState } from '../../core/town';
import type { InteractTarget } from '../../engine/api';
import { ActionButton, AvatarFrame, Badge, Chip, ConfirmDialog, Dock, HudLayer, Icon, IconButton, LevelChip, NavButton, cx, uiSound, type IconName, type Tone } from '../kit';
import { useApp, useProfileId, useSave, useThumb, useUi } from '../app/context';
import type { ScreenId } from '../app/uiState';
import { petLookOf } from '../screens/pet/model';
import { minutesLeft } from '../screens/potions/shared';
import { Joystick } from './Joystick';
import { NextCard } from './NextCard';
import { StillRing, StoryButton, StoryLine } from './StoryHud';
import { WordBubble } from './WordBubble';
import { Welcome } from './Welcome';
import { SecretLayer } from './secrets/SecretLayer';
import { WIDE, useMedia, useWelcomeOpen } from './util';
import './hud.css';

const WALK_TIP = 'walk';

/** Verb, icon and tone of the action button for what the player stands next to. */
export function actionFor(t: InteractTarget, wheelUp = false): { verb: string; icon: IconName; tone: Tone } {
  if (t.kind === 'npc') return { verb: 'Hablar', icon: 'hand', tone: 'berry' };
  if (t.kind === 'visitor') return { verb: 'Saludar', icon: 'heart', tone: 'berry' };
  if (t.kind === 'hider') return { verb: '¡Te encontré!', icon: 'eye', tone: 'honey' };
  if (t.kind === 'book') return { verb: '¡Atrapar!', icon: 'book', tone: 'lilac' };
  if (t.kind === 'gift') return { verb: '¡Abrir!', icon: 'gift', tone: 'berry' };
  if (t.kind === 'story') return { verb: 'Acercarte', icon: 'heart', tone: 'lilac' };
  switch (t.service) {
    case 'questboard': return { verb: 'Ver misiones', icon: 'quests', tone: 'honey' };
    case 'shop': return { verb: 'Entrar', icon: 'shop', tone: 'peach' };
    case 'boutique': return { verb: 'Entrar', icon: 'outfits', tone: 'berry' };
    case 'tree': return { verb: 'Sacudir', icon: 'tree', tone: 'leaf' };
    case 'plot': return { verb: 'Cuidar', icon: 'seed', tone: 'leaf' };
    case 'flower': return { verb: 'Oler', icon: 'flower', tone: 'berry' };
    case 'mailbox': return { verb: 'Abrir', icon: 'mail', tone: 'sky' };
    case 'balloon': return { verb: 'Volar', icon: 'balloon', tone: 'sky' };
    case 'lighthouse': return { verb: 'Ver el faro', icon: 'lighthouse', tone: 'honey' };
    case 'home': return { verb: 'Entrar', icon: 'home', tone: 'peach' };
    case 'pinata': return { verb: '¡Pegarle!', icon: 'gift', tone: 'berry' };
    case 'rosca': return { verb: 'Ver', icon: 'crown', tone: 'honey' };
    case 'reyes': return { verb: 'Partir la rosca', icon: 'crown', tone: 'honey' };
    case 'cafe': return { verb: 'Entrar', icon: 'glass', tone: 'peach' };
    case 'bench': return { verb: 'Sentarse', icon: 'sofa', tone: 'lilac' };
    case 'sign': return { verb: 'Leer', icon: 'book', tone: 'lilac' };
    case 'telescope': return { verb: 'Mirar', icon: 'telescope', tone: 'lilac' };
    case 'fishing': return { verb: 'Pescar', icon: 'fish', tone: 'sky' };
    case 'games': return { verb: 'Jugar', icon: 'puzzle', tone: 'lilac' };
    case 'hide': return { verb: 'Jugar', icon: 'eye', tone: 'honey' };
    case 'maps': return { verb: 'Ver mapas', icon: 'map', tone: 'honey' };
    case 'potions': return { verb: 'Preparar', icon: 'potion', tone: 'lilac' };
    case 'library': return { verb: 'Leer', icon: 'book', tone: 'lilac' };
    case 'cinema': return { verb: 'Ver la película', icon: 'popcorn', tone: 'berry' };
    case 'wheel': return { verb: wheelUp ? 'Subir' : 'Ayudar', icon: 'wheel', tone: 'berry' };
    case 'race': return { verb: 'Carreras', icon: 'cart', tone: 'honey' };
    case 'geodes': return { verb: 'Abrir geodas', icon: 'geode', tone: 'lilac' };
    case 'chimes': return { verb: 'Tocar', icon: 'music', tone: 'sky' };
    case 'bowling': return { verb: 'Jugar', icon: 'bowl', tone: 'berry' };
    case 'aguas': return { verb: 'Atender', icon: 'glass', tone: 'leaf' };
    case 'uvas': return { verb: 'Las doce uvas', icon: 'grapes', tone: 'lilac' };
    case 'bee': return { verb: 'Deletrear', icon: 'flower', tone: 'honey' };
    default: return { verb: 'Ver', icon: 'search', tone: 'berry' };
  }
}

interface DockItem { id: ScreenId; label: string; icon: IconName; tone: Tone }
const DOCK: DockItem[] = [
  { id: 'quests', label: 'Mi día', icon: 'quests', tone: 'honey' },
  { id: 'bag', label: 'Mochila', icon: 'bag', tone: 'peach' },
  { id: 'wardrobe', label: 'Ropa', icon: 'outfits', tone: 'berry' },
  { id: 'album', label: 'Álbum', icon: 'book', tone: 'sky' },
  { id: 'friends', label: 'Amigos', icon: 'heart', tone: 'lilac' },
];

function Me({ onClick }: { onClick: () => void }) {
  const pid = useProfileId();
  const info = useSave((save, env) => (pid ? hud(save, env, pid) : null), [pid]);
  const thumb = useThumb(info ? { kind: 'avatar', avatar: info.profile.avatar, outfit: info.profile.outfit, pose: 'bust', size: 160 } : null);
  if (!info) return null;
  return (
    <button type="button" class="h-me" onClick={onClick} aria-label={`${info.profile.name}, nivel ${info.level.level}. Abrir menú`}>
      <AvatarFrame src={thumb} size={62} tone="lilac" hud class="h-me__avatar">
        <span class="h-me__initial">{info.profile.name.slice(0, 1).toUpperCase()}</span>
      </AvatarFrame>
      <span class="h-me__plate k-hud">
        <span class="h-me__name">{info.profile.name}</span>
        <LevelChip level={info.level.level} progress={info.level.pct} class="h-me__lvl" />
      </span>
    </button>
  );
}

/** Mi mascota: the pet's face (or its egg) in a round button; a paw until an egg is chosen. */
function PetButton({ dot, onClick }: { dot: boolean; onClick: () => void }) {
  const pid = useProfileId();
  const look = useSave((save, env) => (pid ? petLookOf(petOf(save, env, pid)) : null), [pid]);
  const thumb = useThumb(look ? { kind: 'pet', pet: { ...look, asks: null }, size: 128 } : null);
  return (
    <button type="button" class="h-pet" onClick={onClick} aria-label={dot ? 'Mi mascota: te espera' : 'Mi mascota'} title="Mi mascota">
      <AvatarFrame src={thumb} size={52} tone="honey" hud class={cx('h-pet__frame', look?.stage === 'egg' && 'is-egg')}>
        <Icon name="pet" size={34} />
      </AvatarFrame>
      {dot && <Badge variant="dot" class="h-pet__dot" />}
    </button>
  );
}

/** The potion working now: its bottle and the minutes left. A tap asks whether to stop it. */
function PotionButton() {
  const app = useApp();
  const pid = useProfileId();
  const on = useSave((save, env) => (pid ? activePotion(save, env, pid) : null), [pid]);
  const thumb = useThumb(on ? { kind: 'item', item: on.item, size: 96 } : null);
  const [ask, setAsk] = useState(false);
  if (!on) return null;
  const min = minutesLeft(on.leftMs), left = min === 1 ? 'Queda 1 minuto' : `Quedan ${min} minutos`;
  return (
    <>
      <button type="button" class="h-potion" onClick={() => { uiSound('tap'); setAsk(true); }} aria-label={`${on.name}. ${left}. Quitar el efecto`} title={on.name}>
        <AvatarFrame src={thumb} size={52} tone="lilac" hud class="h-potion__frame"><Icon name="potion" size={32} /></AvatarFrame>
        <span class="h-potion__left">{min} min</span>
      </button>
      <ConfirmDialog open={ask} title={on.name} message={`${left} de efecto. ¿Quieres quitarlo ya?`} icon="potion" iconTone="lilac"
        confirmLabel="Quitar" confirmVariant="secondary" cancelLabel="Seguir así"
        onConfirm={() => { setAsk(false); app.audio.sfx('bubble'); app.actions.stopPotion(); }} onCancel={() => setAsk(false)} />
    </>
  );
}

export function Hud() {
  const app = useApp();
  const { ui } = app;
  const pid = useProfileId();
  const info = useSave((save, env) => (pid ? hud(save, env, pid) : null), [pid]);
  const tipSeen = useSave(save => !!save.settings.seenTips[WALK_TIP]);
  const near = useUi(s => s.near);
  const moving = useUi(s => s.moving);
  const wide = useMedia(WIDE);
  const welcome = useWelcomeOpen();
  const wheelUp = useSave(save => townState(save, 'wheel').done);

  // the first time the kid walks, the "how to walk" hint goes away for good
  useEffect(() => { if (moving && !tipSeen) app.actions.markTipSeen(WALK_TIP); }, [moving, tipSeen]);

  if (!info) return null;
  const b = info.badges;
  const mail = b.mail > 0 ? <IconButton icon="mail" label="Buzón" count={b.mail} hud tone="sky" onClick={() => ui.open('mail', {})} class="h-mail" /> : null;
  const act = near ? actionFor(near.target, wheelUp) : null;
  const dockCount = (id: ScreenId): { count?: number; dot?: boolean } => {
    switch (id) {
      case 'quests': return { count: b.quests || undefined, dot: !b.quests && (b.dailyGift || b.dayComplete || b.adventures > 0) };
      case 'bag': return { count: b.bag || undefined, dot: !b.bag && b.boxes > 0 };
      case 'wardrobe': return { count: b.wardrobe || undefined };
      case 'album': return { count: b.collections || undefined };
      default: return {};
    }
  };

  return (
    <>
      <HudLayer
        class={cx('h-hud', moving && 'is-moving')}
        topLeft={
          <div class="h-tl">
            <Me onClick={() => ui.open('menu', {})} />
            {b.pet.show && <PetButton dot={b.pet.dot} onClick={() => ui.open('pet', {})} />}
            <PotionButton />
            <StoryButton quiet={!welcome && info.next.kind === 'story'} />
            {!wide && mail}
          </div>
        }
        topRight={
          <div class="h-tr">
            <div class="h-wallet">
              <Chip icon="pearl" value={info.pearls} label="Perlas" hud fxTarget="pearl" />
              <Chip icon="star" value={info.stars} label="Estrellas" hud fxTarget="star" onClick={() => ui.open('lighthouse', {})} />
              {info.streak.current >= 2 && <Chip icon="streak" value={`${info.streak.current} días`} label="Racha" hud tone="peach" />}
            </div>
            {wide && mail}
          </div>
        }
        action={act && near ? (
          <div class="h-act" key={near.target.kind + near.target.id}>
            <span class="h-act__name k-hud">{near.label}</span>
            <ActionButton icon={act.icon} label={act.verb} tone={act.tone} pulse onClick={() => app.world.useNearest()} />
          </div>
        ) : undefined}
        bottomCard={welcome ? undefined : <NextCard next={info.next} />}
        dock={
          <Dock>
            {DOCK.map(d => <NavButton key={d.id} icon={d.icon} label={d.label} tone={d.tone} {...dockCount(d.id)} onClick={() => ui.open(d.id, {})} />)}
          </Dock>
        }
      >
        <StillRing />
        <StoryLine />
        <WordBubble />
        {!welcome && <SecretLayer />}
        {!tipSeen && !welcome && (
          <div class="h-tip k-hud" role="note">
            <span class="h-tip__hand" aria-hidden="true">
              <Icon name="hand" size={34} />
            </span>
            <span class="h-tip__text">Arrastra para caminar<br />o toca para ir</span>
          </div>
        )}
      </HudLayer>
      <Joystick />
      <Welcome />
    </>
  );
}

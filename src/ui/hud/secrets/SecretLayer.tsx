/**
 * Secretos over the island (one line in Hud.tsx mounts it, inside the HUD's free middle):
 *   Foto        the round button that takes out the camera (Modo foto); a dot until it was used once
 *   Gestos      a round button with six gestures (wave, dance, sit…): how a player "talks" to the island
 *   a button    what can be pressed at a place with a surprise ("Echar una perla", with its price)
 *   a bubble    whoever speaks, with a portrait; Don Pulpo's has two answers
 *   a card      "¡Encontraste un secreto!" or a duck that was found: never in the way, it leaves by itself
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { PRESS, SAY, SPEAKERS, type SpeakerId } from '../../../data/secrets';
import type { EmoteName } from '../../../engine/api';
import { answerBoot, pressSecret } from './actions';
import { ActionButton, AvatarFrame, Icon, SpeechBubble, cx, uiSound, usePresence, type IconName, type Tone } from '../../kit';
import { useApp, useSave, useThumb, useUi } from '../../app/context';
import { secretHud, useSecretHud, type SecretCard, type SecretLineShown } from './state';
import './secrets.css';

const GESTURES: { id: EmoteName; label: string; icon: IconName; tone: Tone }[] = [
  { id: 'wave', label: 'Saludar', icon: 'hand', tone: 'peach' },
  { id: 'dance', label: 'Bailar', icon: 'music', tone: 'berry' },
  { id: 'sit', label: 'Sentarse', icon: 'sofa', tone: 'lilac' },
  { id: 'cheer', label: 'Festejar', icon: 'sparkle', tone: 'honey' },
  { id: 'think', label: 'Pensar', icon: 'hint', tone: 'sky' },
  { id: 'spin', label: 'Girar', icon: 'refresh', tone: 'leaf' },
];

function Gestures() {
  const app = useApp();
  const moving = useUi(s => s.moving);
  const [open, setOpen] = useState(false);
  const [mounted, phase] = usePresence(open, 180);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (moving) setOpen(false); }, [moving]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent): void => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', away, true); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div class="sx-gest" ref={box}>
      {mounted && (
        <div class={cx('sx-gest__menu k-hud', phase === 'out' && 'is-out')} role="group" aria-label="Gestos">
          {GESTURES.map(g => (
            <button key={g.id} type="button" class={`sx-gest__item tone-${g.tone}`} onClick={() => { uiSound('tap'); setOpen(false); app.world.emote(g.id); }}>
              <span class="sx-gest__pic"><Icon name={g.icon} size={30} /></span>{g.label}
            </button>
          ))}
        </div>
      )}
      <button type="button" class={cx('sx-gest__open', open && 'is-open')} aria-expanded={open} aria-label="Gestos" title="Gestos" onClick={() => { uiSound('tap'); setOpen(o => !o); }}>
        <Icon name="hand" size={32} />
      </button>
    </div>
  );
}

const PHOTO_TIP = 'photo';

function Camera() {
  const app = useApp();
  const used = useSave(s => !!s.settings.seenTips[PHOTO_TIP]);
  return (
    <button type="button" class="sx-gest__open sx-cam" aria-label="Tomar una foto" title="Foto" onClick={() => { uiSound('open'); if (!used) app.actions.markTipSeen(PHOTO_TIP); app.ui.open('photo', {}); }}>
      <Icon name="camera" size={34} />{!used && <i class="sx-cam__dot" aria-hidden="true" />}
    </button>
  );
}

/** Somebody's face: any model of the game, in a round frame. */
function Portrait({ who, size }: { who: string; size: number }) {
  const src = useThumb({ kind: 'model', model: SPEAKERS[who as SpeakerId]?.model ?? 'sec_tentacle_bust', size: 192 });
  return <AvatarFrame src={src} size={size} tone="lilac" class="sx-face"><span /></AvatarFrame>;
}

const TONES: Partial<Record<string, Tone>> = { pulpo: 'lilac', tentaculo: 'lilac', raton: 'honey', cangrejo: 'coral', luna: 'sky', fuente: 'sky', pez: 'sky', concha: 'berry', casita: 'peach', puerta: 'peach' };

function Speaks({ line }: { line: SecretLineShown }) {
  const s = SPEAKERS[line.who as SpeakerId];
  if (!s?.name) {
    // (nobody in particular: the sheep being counted, the sky)
    return <p class={cx('sx-word k-hud', line.who === 'borrego' && 'is-count', line.who === 'estrellas' && 'is-sky')} key={line.key} role="status" lang={line.who === 'borrego' && line.text !== SAY.sheepSleep ? 'en' : undefined}>{line.text}</p>;
  }
  return <SpeechBubble key={line.key} name={s.name} text={line.text} tone={TONES[line.who] ?? 'lilac'} avatar={<Portrait who={line.who} size={76} />} class="sx-say" />;
}

function Asks() {
  const app = useApp();
  return (
    <SpeechBubble<'yes' | 'no'> name={SPEAKERS.tentaculo.name} text={SAY.bootAsk} tone="lilac" avatar={<Portrait who="tentaculo" size={76} />} class="sx-say sx-ask"
      choices={[{ value: 'yes', label: SAY.bootYes, variant: 'primary' }, { value: 'no', label: SAY.bootNo }]}
      onChoice={v => answerBoot(app, v === 'yes')} />
  );
}

const CARD_MS = 7000;

function Prize({ item }: { item: string }) {
  const app = useApp();
  const src = useThumb({ kind: 'item', item, size: 112 });
  return <span class="sx-card__prize">{src ? <img src={src} alt="" draggable={false} /> : <Icon name="gift" size={26} />}{app.game.data.items[item]?.name}</span>;
}

function Found({ card, onGone }: { card: SecretCard; onGone: () => void }) {
  const app = useApp();
  const [open, setOpen] = useState(true);
  const [mounted, phase] = usePresence(open, 260);
  const secret = card.kind === 'secret';
  const src = useThumb({ kind: 'model', model: secret ? `sec_pic_${card.id}` : `duck_${card.id}`, size: 224 });
  useEffect(() => { const t = setTimeout(() => setOpen(false), CARD_MS); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!mounted) onGone(); }, [mounted]);
  const boxes = secret ? card.reward.boxes ?? [] : [];
  const items = secret ? (card.reward.items ?? []).map(i => i.item) : card.prize ? [card.prize] : [];
  if (!mounted) return null;
  return (
    <button type="button" class={cx('sx-card', !secret && 'is-duck', phase === 'out' && 'is-out')} aria-live="polite" onClick={() => { uiSound('open'); setOpen(false); app.ui.open('album', { tab: 'secrets' }); }}>
      <span class="sx-stamp">{src ? <img src={src} alt="" draggable={false} /> : <Icon name={secret ? 'sparkle' : 'water'} size={40} />}</span>
      <span class="sx-card__text">
        <span class="sx-card__hi">{secret ? '¡Encontraste un secreto!' : card.prize ? '¡Los doce patitos!' : '¡Cuac! Encontraste un patito'}</span>
        <span class="sx-card__title">{secret ? card.title : card.name}</span>
        {secret ? (
          <span class="sx-card__pay">
            {!!card.reward.pearls && <span><Icon name="pearl" size={22} />+{card.reward.pearls}</span>}
            {!!card.reward.xp && <span><Icon name="xp" size={22} />+{card.reward.xp}</span>}
            {boxes.map(b => <span key={b}><Icon name={b === 'big' ? 'boxBig' : b === 'medium' ? 'boxMedium' : 'boxSmall'} size={24} />{b === 'big' ? 'Una Cajota' : 'Una Cajita'}</span>)}
          </span>
        ) : <span class="sx-card__line">{card.found} de {card.total} · Ahora nada en el estanque.</span>}
        {items.length > 0 && <span class="sx-card__pay">{items.map(i => <Prize key={i} item={i} />)}</span>}
      </span>
      <span class="sx-card__go" aria-hidden="true"><Icon name="next" size={24} mono /></span>
    </button>
  );
}

export function SecretLayer() {
  const app = useApp();
  const s = useSecretHud();
  const busy = useUi(u => u.moments.length > 0);
  const card = s.cards[0];
  const press = s.near ? PRESS[s.near] : null;
  const gone = (): void => { if (secretHud.get().cards[0] === card) secretHud.set({ cards: secretHud.get().cards.slice(1) }); };
  return (
    <div class={cx('sx', (s.scene || s.ask) && 'is-scene')}>
      {/* (the card waits while another surprise is on the stage) */}
      {card && !busy && !s.scene && <Found key={`${card.kind}-${card.id}`} card={card} onGone={gone} />}
      <div class="sx__low">
        {!s.scene && !s.ask && <div class="sx-left"><Camera /><Gestures /></div>}
        {s.say ? <Speaks line={s.say} /> : s.ask ? <Asks /> : null}
        {press && !s.say && s.near && (
          <div class="h-act sx-press" key={s.near}>
            <span class="h-act__name k-hud">{press.name}</span>
            <ActionButton icon={press.icon as IconName} label={press.verb} tone="lilac" onClick={() => pressSecret(app, s.near!)} />
            {s.near === 'deseo' && <span class="sx-press__price k-hud" aria-label="Cuesta 1 perla"><Icon name="pearl" size={20} />{CONFIG.secrets.wishPearls}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

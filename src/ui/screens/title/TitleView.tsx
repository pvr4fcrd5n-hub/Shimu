/**
 * The title screen from plain data (the connected screen is ../Title.tsx; the UI gallery draws
 * these too). Three cases (./model.ts): players here (big cards, then the family's players on other
 * devices as small cards), a parents' device (small cards, a clear "Zona de papás"), and no
 * players (with "Ya tenemos familia" when the site offers the family cloud). Also the small sheet
 * of a player who plays on another device, and the frame of the "Ya tenemos familia" steps.
 */
import type { ComponentChildren, VNode } from 'preact';
import { cloudErrorText, type CloudError } from '../../../core/cloud';
import type { ProfileCard } from '../../../core/selectors';
import { Button, Icon, IconButton, Panel, Sheet, cx, type Tone } from '../../kit';
import { Logo } from '../../hud/Logo';
import { Lumi } from '../../hud/Lumi';
import { bringText } from '../../cloud/WhoPlaysHere';
import { updatedText } from '../../cloud/model';
import type { TitleModel } from './model';
import './TitleCloud.css';

const TONES: Tone[] = ['berry', 'sky', 'leaf', 'honey'];

/** A player's picture: the connected screen renders the 3D thumbnail, the gallery an initial. */
export type PicComponent = (props: { p: ProfileCard; size: number }) => VNode | null;

/** The name's first letter, while (or instead of) the picture. */
export const InitialPic: PicComponent = ({ p }) => <span class="t-card__initial">{p.name.slice(0, 1).toUpperCase()}</span>;

function PlayerCard({ p, tone, onPick, delay, Pic }: { p: ProfileCard; tone: Tone; onPick: () => void; delay: number; Pic: PicComponent }) {
  return (
    <button type="button" class={cx('t-card', `tone-${tone}`)} style={{ '--delay': `${delay}ms` } as Record<string, string>}
      onClick={onPick} aria-label={`Jugar como ${p.name}, nivel ${p.level}`}>
      <span class="t-card__pic" style={{ '--ring': p.avatar.accent } as Record<string, string>}>
        <Pic p={p} size={256} />
      </span>
      <span class={cx('t-card__name', p.name.length > 10 ? 't-card__name--xlong' : p.name.length > 7 && 't-card__name--long')}>{p.name}</span>
      <span class="t-card__lvl"><Icon name="xp" size={20} />Nivel {p.level}</span>
      {p.active && <span class="t-card__now u-washi">Jugando</span>}
    </button>
  );
}

/** A family player who plays on another device: smaller, quieter. */
function AwayCard({ p, onPick, delay, Pic }: { p: ProfileCard; onPick: () => void; delay: number; Pic: PicComponent }) {
  return (
    <li class="t-away__item" style={{ '--delay': `${delay}ms` } as Record<string, string>}>
      <button type="button" class="t-away__card" onClick={onPick} aria-label={`${p.name} juega en otro dispositivo`}>
        <span class="t-away__picwrap">
          <span class="t-away__pic" style={{ '--ring': p.avatar.accent } as Record<string, string>}><Pic p={p} size={128} /></span>
          <span class="t-away__badge" aria-hidden="true"><Icon name="cloud" size={16} /></span>
        </span>
        <span class="t-away__text">
          <span class={cx('t-away__name', p.name.length > 9 && 't-away__name--long')}>{p.name}</span>
          <span class="t-away__where"><span class="t-away__where-verb">juega </span>en otro dispositivo</span>
        </span>
      </button>
    </li>
  );
}

export interface TitleViewProps {
  model: TitleModel;
  /** "Volver al juego" (the title opened from the menu while someone plays). */
  canGoBack: boolean;
  Pic: PicComponent;
  onBack: () => void;
  onPick: (id: string) => void;
  onPickAway: (id: string) => void;
  onNew: () => void;
  onJoin: () => void;
  onParent: () => void;
  /** The name of the game, drawn (the real title's letters sound when they are touched). */
  Brand?: (props: object) => VNode;
}

export function TitleView({ model: m, Brand = Logo, canGoBack, Pic, onBack, onPick, onPickAway, onNew, onJoin, onParent }: TitleViewProps) {
  const parents = m.case === 'parents';
  const n = m.local.length;
  return (
    <div class={cx('t-screen', m.case === 'empty' && 't-screen--empty', parents && 't-screen--parents', m.elsewhere.length > 0 && 't-screen--away')}>
      {canGoBack && <IconButton icon="back" label="Volver al juego" hud class="t-back" onClick={onBack} />}
      <header class="t-top">
        <Brand />
      </header>

      <section class="t-bottom" aria-labelledby="t-who">
        {m.case === 'players' && (
          <>
            <h2 class="t-who" id="t-who">¿Quién juega hoy?</h2>
            <div class={cx('t-cards', `t-cards--n${Math.min(n, 4)}`, m.elsewhere.length > 0 && 't-cards--with-away')}>
              {m.local.map((p, i) => <PlayerCard key={p.id} p={p} Pic={Pic} tone={TONES[i % TONES.length]} delay={120 + i * 90} onPick={() => onPick(p.id)} />)}
            </div>
          </>
        )}
        {parents && (
          <div class="t-hello t-hello--parents">
            <span class="t-parents__medal tone-honey" aria-hidden="true"><Icon name="parent" size={40} /></span>
            <h2 class="t-who" id="t-who">Este es un dispositivo de papás.</h2>
          </div>
        )}
        {m.case === 'empty' && (
          <div class="t-hello">
            <Lumi mood="cheer" size={74} />
            <h2 class="t-who" id="t-who">¡Hola! ¿Quién va a jugar?</h2>
          </div>
        )}
        {m.elsewhere.length > 0 && (
          <ul class={cx('t-away', `t-away--n${Math.min(m.elsewhere.length, 4)}`)} aria-label="Juegan en otro dispositivo">
            {m.elsewhere.map((p, i) => <AwayCard key={p.id} p={p} Pic={Pic} delay={200 + (n + i) * 90} onPick={() => onPickAway(p.id)} />)}
          </ul>
        )}
        <div class={cx('t-actions', parents && 't-actions--parents')}>
          {parents && (
            <Button variant="primary" size="lg" icon="parent" hud class="t-parent t-parent--main" onClick={onParent}>Zona de papás</Button>
          )}
          {m.room && (
            <Button variant={n || parents ? 'secondary' : 'primary'} size={n || parents ? 'md' : 'lg'} icon="plus" hud onClick={onNew} class="t-new">
              {n || parents ? 'Nuevo jugador' : 'Crear mi personaje'}
            </Button>
          )}
          {m.offerJoin && (
            <Button variant="secondary" size="md" icon="cloud" hud class="t-join" onClick={onJoin}>Ya tenemos familia</Button>
          )}
          {!parents && (
            <Button variant="secondary" size="sm" icon="parent" hud class="t-parent" onClick={onParent}>Zona de papás</Button>
          )}
        </div>
      </section>
    </div>
  );
}

export interface AwaySheetProps {
  /** The player tapped (null: closed). */
  p: ProfileCard | null;
  now: number;
  busy: boolean;
  error: CloudError | null;
  /** The family has a PIN: "Traer aquí" asks for it. */
  pin: boolean;
  Pic: PicComponent;
  onBring: () => void;
  onClose: () => void;
  /** Hidden for a moment (the PIN pad is over it) without forgetting the player. */
  hidden?: boolean;
  /** The family is no longer in the cloud: nothing can be moved; point the grown-up to the Zona de papás. */
  gone?: boolean;
  /** "Zona de papás" (shown while the family is gone). */
  onParent?: () => void;
}

/** "Luna juega en otro dispositivo." with "Traer aquí" (behind the PIN) and "Cerrar". */
export function AwaySheet({ p, now, busy, error, pin, Pic, onBring, onClose, hidden, gone, onParent }: AwaySheetProps) {
  return (
    <Sheet
      open={!!p && !hidden}
      onClose={() => { if (!busy) onClose(); }}
      dismissible={!busy}
      title={p?.name ?? ''}
      icon="cloud"
      iconTone="sky"
      size="sm"
      footer={p ? (
        <div class="t-sheet__foot">
          <Button variant="secondary" size="lg" disabled={busy} onClick={onClose}>Cerrar</Button>
          {gone
            ? onParent && <Button variant="primary" size="lg" icon="parent" onClick={onParent} class="t-sheet__bring">Zona de papás</Button>
            : (
              <Button variant="primary" size="lg" icon={error ? 'refresh' : pin ? 'lock' : 'home'} busy={busy} onClick={onBring} class="t-sheet__bring">
                {error ? 'Reintentar' : 'Traer aquí'}
              </Button>
            )}
        </div>
      ) : undefined}
    >
      {p && (
        <div class="t-sheet">
          <span class="t-sheet__pic" style={{ '--ring': p.avatar.accent } as Record<string, string>}><Pic p={p} size={256} /></span>
          <p class="t-sheet__lead">{p.name} juega en otro dispositivo.</p>
          {p.seenAt !== null && <p class="t-sheet__ago">{updatedText(now, p.seenAt)}</p>}
          {gone ? (
            // calm: a child may be the one reading it
            <p class="t-sheet__text">Por ahora no se puede traer aquí. Un adulto puede revisarlo en Zona de papás → Familia.</p>
          ) : (
            <>
              <p class="t-sheet__text">Con «Traer aquí», {bringText(p.name)}</p>
              {pin && <p class="t-sheet__pin"><Icon name="lock" size={20} />Te pediremos el PIN de papás.</p>}
              {error && <p class="t-sheet__error" role="alert"><Icon name="info" size={20} />{cloudErrorText(error, 'bringHere')}</p>}
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** The frame of the "Ya tenemos familia" steps (the code, then "¿Quién juega aquí?"), over the title. */
export function TitleFlowFrame({ onClose, closeLabel = 'Volver', children }: { onClose: () => void; closeLabel?: string; children: ComponentChildren }) {
  return (
    <div class="t-flow" role="dialog" aria-modal="true" aria-label="Nube de familia">
      <Panel title="Nube de familia" icon="cloud" iconTone="sky" onClose={onClose} closeLabel={closeLabel} class="t-flow__panel">
        <div class="t-flow__body">{children}</div>
      </Panel>
    </div>
  );
}

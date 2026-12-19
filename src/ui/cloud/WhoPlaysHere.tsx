/**
 * "¿Quién juega aquí?" (shared step: after a join in the parents' "Familia" page, and on the title
 * screen after "Ya tenemos familia"). The family's players as cards: who plays here already, and
 * "Traer aquí" for the others (a confirmation, then `app.cloud.bringHere`); "Jugador nuevo" when the
 * family has room; "Nadie: este es un dispositivo de papás" (or "Listo" once someone plays here).
 *
 * Connected (reads the save, calls the client):
 *   <WhoPlaysHere unlocked onNewPlayer={() => app.ui.open('creator', {})} onDone={r => …} />
 *   - `unlocked`: the parent is already inside the PIN-gated Zona de papás. Without it, moving a
 *     player asks the family's PIN first (the Zona de papás Gate), when the family has one.
 *   - `onBrought(id)`: after each successful move (e.g. the title screen may start playing).
 *   - `onDone({ brought, nobody })`: "Listo" or "Nadie…" was tapped.
 * Pure view for the gallery: `WhoPlaysHereView`.
 */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { cloudErrorText, type CloudError, type CloudResult } from '../../core/cloud';
import { cloudInfo } from '../../core/selectors';
import type { ProfileId } from '../../core/types';
import { useApp, useSave } from '../app/context';
import { AvatarFrame, Button, ConfirmDialog, Icon, cx } from '../kit';
import { ChildAvatar } from '../screens/parent/common';
import { Gate } from '../screens/parent/Gate';
import { agoText } from './model';
import { useNow } from './useCloud';
import './cloud.css';

export interface WhoPlayer {
  id: ProfileId;
  name: string;
  level: number;
  /** Plays on this device. */
  here: boolean;
  /** For one on another device: when its device last uploaded it (this device's clock), or null. */
  seenAt: number | null;
}

/** The confirmation every "Traer aquí" shows. */
export const bringText = (name: string): string => `${name} dejará de jugar en el otro dispositivo y seguirá aquí con todo su avance.`;

export interface WhoPlaysHereViewProps {
  players: WhoPlayer[];
  now: number;
  /** "Jugador nuevo" (omit to hide: no room, or the caller does not offer it). */
  onNewPlayer?: () => void;
  /** Move a player here (after the confirmation, and the PIN when the caller asks for it). */
  onBring: (id: ProfileId) => Promise<CloudResult>;
  onDone: (r: { brought: ProfileId[]; nobody: boolean }) => void;
  /** A portrait (default: the name's initial in a round frame). */
  avatar?: (p: WhoPlayer, size: number) => ComponentChildren;
  /** Asked before the move; resolve true to go on (the PIN gate), false to cancel. */
  guard?: (p: WhoPlayer) => Promise<boolean>;
  title?: string;
  lead?: string;
  /** Gallery: open the confirmation for this player at once. */
  initialAsk?: ProfileId;
  /** Gallery: show this error at once. */
  initialError?: { id: ProfileId; error: CloudError };
}

export const initialAvatar = (p: { name: string }, size: number) => (
  <AvatarFrame size={size} tone="lilac" label={p.name}>
    <span class="s-cloud-initial" style={{ fontSize: `${Math.round(size * 0.42)}px` }}>{p.name.slice(0, 1).toUpperCase()}</span>
  </AvatarFrame>
);

export function WhoPlaysHereView({
  players, now, onNewPlayer, onBring, onDone, avatar = initialAvatar, guard, title = '¿Quién juega aquí?',
  lead = 'Elige quién juega en este dispositivo. Puedes cambiarlo después en la Zona de papás.', initialAsk, initialError,
}: WhoPlaysHereViewProps) {
  const [ask, setAsk] = useState<WhoPlayer | null>(() => players.find(p => p.id === initialAsk) ?? null);
  const [busy, setBusy] = useState<ProfileId | null>(null);
  const [error, setError] = useState<{ id: ProfileId; error: CloudError } | null>(initialError ?? null);
  const [brought, setBrought] = useState<ProfileId[]>([]);
  const someoneHere = players.some(p => p.here);
  // with several players "Nadie…" would sit below every card (off a phone's screen): it comes first then
  const nobodyFirst = !someoneHere && players.length >= 3;
  const nobody = (
    <Button variant="secondary" size="lg" icon="parent" block disabled={busy !== null} onClick={() => onDone({ brought, nobody: true })}>
      Nadie: este es un dispositivo de papás
    </Button>
  );

  const bring = async (p: WhoPlayer): Promise<void> => {
    setAsk(null);
    if (guard && !(await guard(p))) return;
    setBusy(p.id);
    setError(null);
    const r = await onBring(p.id);
    setBusy(null);
    if (r.ok) setBrought(b => [...b, p.id]);
    else setError({ id: p.id, error: r.error });
  };

  return (
    <div class="s-cloud-who">
      <header class="s-cloud-who__head">
        <span class="s-cloud-who__medal tone-sky" aria-hidden="true"><Icon name="hug" size={40} /></span>
        <h2 class="s-cloud-who__title">{title}</h2>
        {lead && <p class="s-cloud-who__lead">{lead}</p>}
      </header>
      {nobodyFirst && nobody}
      <ul class="s-cloud-who__list">
        {players.map(p => (
          <li key={p.id} class={cx('s-cloud-who__card', p.here && 'is-here')}>
            {avatar(p, 72)}
            <div class="s-cloud-who__info">
              <span class="s-cloud-who__name">{p.name}</span>
              <span class="s-cloud-who__where">
                {p.here
                  ? <><Icon name="check" size={20} />Juega aquí · Nivel {p.level}</>
                  : <>Juega en otro dispositivo{p.seenAt !== null ? ` · actualizado ${agoText(now, p.seenAt)}` : ''}</>}
              </span>
              {error?.id === p.id && (
                <span class="s-cloud-who__error" role="alert"><Icon name="info" size={20} />{cloudErrorText(error.error, 'bringHere')}</span>
              )}
            </div>
            {!p.here && (
              <Button variant={error?.id === p.id ? 'primary' : 'secondary'} size="md" icon={error?.id === p.id ? 'refresh' : 'home'}
                busy={busy === p.id} disabled={busy !== null && busy !== p.id} class="s-cloud-who__bring"
                onClick={() => (error?.id === p.id ? void bring(p) : setAsk(p))}>
                {error?.id === p.id ? 'Reintentar' : 'Traer aquí'}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <div class="s-cloud-who__more">
        {onNewPlayer && (
          <Button variant="secondary" size="lg" icon="plus" block disabled={busy !== null} onClick={onNewPlayer}>Jugador nuevo</Button>
        )}
        {someoneHere ? (
          <Button variant="primary" size="lg" icon="check" block disabled={busy !== null} onClick={() => onDone({ brought, nobody: false })}>Listo</Button>
        ) : !nobodyFirst && nobody}
      </div>
      <ConfirmDialog
        open={!!ask}
        title={ask ? `¿Traer a ${ask.name} aquí?` : ''}
        message={ask ? bringText(ask.name) : undefined}
        icon="home"
        iconTone="sky"
        confirmLabel="Sí, traer"
        onConfirm={() => { if (ask) void bring(ask); }}
        onCancel={() => setAsk(null)}
      />
    </div>
  );
}

/** The family's players for this step, from the save. */
export function whoPlayers(save: Parameters<typeof cloudInfo>[0]): WhoPlayer[] {
  return cloudInfo(save).players.map(p => ({ id: p.card.id, name: p.card.name, level: p.card.level, here: p.here, seenAt: p.seenAt }));
}

export interface WhoPlaysHereProps {
  /** Inside the PIN-gated Zona de papás already: no PIN before a move. */
  unlocked?: boolean;
  /** "Jugador nuevo" (shown only while the family has room). */
  onNewPlayer?: () => void;
  onBrought?: (id: ProfileId) => void;
  onDone: (r: { brought: ProfileId[]; nobody: boolean }) => void;
  title?: string;
  lead?: string;
}

/** Connected "¿Quién juega aquí?". */
export function WhoPlaysHere({ unlocked, onNewPlayer, onBrought, onDone, title, lead }: WhoPlaysHereProps) {
  const app = useApp();
  const players = useSave(save => whoPlayers(save));
  const hasPin = useSave(save => save.family.pin !== null);
  const room = useSave(save => save.order.length < CONFIG.limits.maxProfiles);
  const now = useNow();
  const [gate, setGate] = useState<((ok: boolean) => void) | null>(null);
  const [gateName, setGateName] = useState('');
  const [passed, setPassed] = useState(false);

  const guard = (p: WhoPlayer): Promise<boolean> => {
    if (unlocked || passed || !hasPin) return Promise.resolve(true);
    setGateName(p.name);
    return new Promise(res => setGate(() => res));
  };
  const endGate = (ok: boolean): void => {
    if (ok) setPassed(true);
    gate?.(ok);
    setGate(null);
  };

  return (
    <>
      <WhoPlaysHereView
        players={players}
        now={now}
        title={title}
        lead={lead}
        onNewPlayer={room ? onNewPlayer : undefined}
        avatar={(p, size) => <ChildAvatar pid={p.id} size={size} />}
        guard={guard}
        onBring={async id => {
          const r = await app.cloud.bringHere(id);
          if (r.ok) onBrought?.(id);
          return r;
        }}
        onDone={onDone}
      />
      {gate && (
        <div class="s-cloud-gate" role="dialog" aria-modal="true" aria-label="PIN de la familia">
          <Gate hasPin setupDone reason={`Para traer a ${gateName} a este dispositivo.`} onUnlock={() => endGate(true)} onClose={() => endGate(false)} />
        </div>
      )}
    </>
  );
}

import { Icon, type IconName } from '../icons';
import { Button, type Tone } from './Button';
import { cx, formatNumber } from './motion';
import { uiSound } from './sound';
import './quest.css';

export type QuestStatus = 'open' | 'pending' | 'done' | 'passed';

export interface QuestReward {
  icon: IconName;
  amount: number;
  /** Accessible name ("perlas"). */
  label?: string;
}

export interface QuestCardProps {
  icon: IconName;
  /** Tone of the icon tile (category colour). */
  tone?: Tone;
  title: string;
  /** Short helper line ("En la mañana", "Con Tula"). */
  subtitle?: string;
  rewards?: QuestReward[];
  status?: QuestStatus;
  /** Main action (default "¡Ya lo hice!"). Hidden unless status is open. */
  primaryLabel?: string;
  primaryIcon?: IconName;
  onPrimary?: () => void;
  /** Quiet action (default "Hoy no"). Hidden unless status is open. */
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Disable the secondary action (e.g. no passes left today). */
  secondaryDisabled?: boolean;
  busy?: boolean;
  /** Smaller card for the HUD ("next quest"): over the world, tighter spacing. */
  compact?: boolean;
  /** Extra progress line for island quests, e.g. { value: 2, max: 3 }. */
  progress?: { value: number; max: number };
  /** Reads it aloud: the picture becomes a button with a little speaker on its corner. */
  onSpeak?: () => void;
  class?: string;
}

const STATUS: Record<Exclude<QuestStatus, 'open'>, { text: string; icon: IconName }> = {
  pending: { text: 'Esperando a papás', icon: 'clock' },
  done: { text: '¡Hecho!', icon: 'check' },
  passed: { text: 'Hoy no', icon: 'moon' },
};

/** One quest: icon tile, title, subtitle, reward chips, actions, status stamp. */
export function QuestCard({
  icon,
  tone = 'sky',
  title,
  subtitle,
  rewards,
  status = 'open',
  primaryLabel = '¡Ya lo hice!',
  primaryIcon = 'check',
  onPrimary,
  secondaryLabel = 'Hoy no',
  onSecondary,
  secondaryDisabled,
  busy,
  compact,
  progress,
  onSpeak,
  class: cls,
}: QuestCardProps) {
  const st = status === 'open' ? null : STATUS[status];
  return (
    <article class={cx('k-quest', `is-${status}`, compact && 'k-quest--compact k-hud', cls)} aria-label={`${title}${st ? `, ${st.text}` : ''}`}>
      <div class="k-quest__main">
        {onSpeak ? (
          <button type="button" class={cx('k-quest__tile', 'k-quest__hear', `tone-${tone}`)} onClick={() => { uiSound('tap'); onSpeak(); }} aria-label={`Escuchar: ${title}`}>
            <Icon name={icon} size={compact ? 38 : 44} />
            <span class="k-quest__ear"><Icon name="speaker" size={20} /></span>
          </button>
        ) : (
          <span class={cx('k-quest__tile', `tone-${tone}`)} aria-hidden="true">
            <Icon name={icon} size={compact ? 38 : 44} />
          </span>
        )}
        <div class="k-quest__text">
          <h3 class="k-quest__title">{title}</h3>
          {subtitle && <p class="k-quest__sub">{subtitle}</p>}
          {rewards?.length ? (
            <ul class="k-quest__rewards" aria-label="Premio">
              {rewards.map((r) => (
                <li key={r.icon} class="k-quest__reward">
                  <Icon name={r.icon} size={22} />
                  <span>{formatNumber(r.amount)}</span>
                  {r.label && <span class="u-sr-only">{r.label}</span>}
                </li>
              ))}
            </ul>
          ) : null}
          {progress && (
            <span class="k-quest__prog" role="progressbar" aria-valuemin={0} aria-valuemax={progress.max} aria-valuenow={progress.value}>
              <span class="k-quest__progbar">
                <span style={{ width: `${Math.min(1, progress.value / Math.max(1, progress.max)) * 100}%` }} />
              </span>
              <span class="k-quest__progtext">
                {progress.value}/{progress.max}
              </span>
            </span>
          )}
        </div>
        {st && (
          <span class={cx('k-quest__stamp', `is-${status}`)}>
            <Icon name={st.icon} size={20} mono={status !== 'passed'} />
            {st.text}
          </span>
        )}
      </div>
      {status === 'open' && (onPrimary || onSecondary) && (
        <div class="k-quest__actions">
          {onSecondary && (
            <Button variant="ghost" size="sm" onClick={onSecondary} disabled={secondaryDisabled || busy}>
              {secondaryLabel}
            </Button>
          )}
          {onPrimary && (
            <Button variant="good" size={compact ? 'sm' : 'md'} icon={primaryIcon} onClick={onPrimary} busy={busy} sound="success" class="k-quest__primary">
              {primaryLabel}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

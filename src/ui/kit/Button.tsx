import type { ButtonHTMLAttributes, ComponentChildren, TargetedMouseEvent } from 'preact';
import { Icon, type IconName } from '../icons';
import { uiSound, type UiSoundName } from './sound';
import { cx } from './motion';
import { Badge } from './Chip';
import './button.css';

export type Tone = 'paper' | 'berry' | 'coral' | 'peach' | 'honey' | 'leaf' | 'sky' | 'lilac';
export type ButtonVariant = 'primary' | 'secondary' | 'good' | 'warn' | 'ghost';
export type ButtonSize = 'lg' | 'md' | 'sm';

const VARIANT_TONE: Record<ButtonVariant, Tone | null> = {
  primary: 'berry',
  secondary: 'paper',
  good: 'leaf',
  warn: 'coral',
  ghost: null,
};

type NativeButton = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size' | 'icon' | 'label'>;

function clickWithSound(sound: UiSoundName | false | undefined, fn: ((e: TargetedMouseEvent<HTMLButtonElement>) => void) | undefined) {
  return (e: TargetedMouseEvent<HTMLButtonElement>) => {
    if (sound !== false) uiSound(sound ?? 'tap');
    fn?.(e);
  };
}

export interface ButtonProps extends NativeButton {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Any palette tone; overrides the variant colour. */
  tone?: Tone;
  icon?: IconName;
  iconRight?: IconName;
  /** Shows a spinner, keeps the width, ignores taps, sets aria-busy. */
  busy?: boolean;
  /** Full width. */
  block?: boolean;
  /** Over the 3D world: white outline + lilac shadow. */
  hud?: boolean;
  /** Sound on tap (default 'tap'); false = silent. */
  sound?: UiSoundName | false;
  onClick?: (e: TargetedMouseEvent<HTMLButtonElement>) => void;
  children?: ComponentChildren;
}

/** Chunky pill button with a darker lip that compresses on press. */
export function Button({
  variant = 'primary',
  size = 'md',
  tone,
  icon,
  iconRight,
  busy,
  block,
  hud,
  sound,
  disabled,
  onClick,
  children,
  class: cls,
  type = 'button',
  ...rest
}: ButtonProps) {
  const t = tone ?? VARIANT_TONE[variant];
  const iconSize = size === 'lg' ? 30 : size === 'md' ? 26 : 22;
  return (
    <button
      {...rest}
      type={type}
      class={cx('k-btn', `k-btn--${size}`, variant === 'ghost' && !tone ? 'k-btn--ghost' : t && `tone-${t}`, block && 'k-btn--block', hud && 'k-hud', busy && 'is-busy', cls as string)}
      disabled={disabled}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={busy ? undefined : clickWithSound(sound, onClick)}
    >
      <span class="k-btn__face">
        {icon && <Icon name={icon} size={iconSize} class="k-btn__icon" />}
        {children != null && <span class="k-btn__label">{children}</span>}
        {iconRight && <Icon name={iconRight} size={iconSize} class="k-btn__icon" />}
      </span>
      {busy && (
        <span class="k-btn__busy" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </button>
  );
}

export interface IconButtonProps extends NativeButton {
  icon: IconName;
  /** Accessible name (required: the button has no visible text). */
  label: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: Tone;
  /** Count badge (hidden when 0/undefined). */
  count?: number;
  /** Small "new" dot. */
  dot?: boolean;
  hud?: boolean;
  /** Draw the icon as a single-colour outline. */
  mono?: boolean;
  sound?: UiSoundName | false;
  onClick?: (e: TargetedMouseEvent<HTMLButtonElement>) => void;
}

/** Round icon-only button (close, settings, mail…), optional badge or dot. */
export function IconButton({ icon, label, size = 'md', tone = 'paper', count, dot, hud, mono, sound, onClick, class: cls, type = 'button', ...rest }: IconButtonProps) {
  const iconSize = size === 'lg' ? 40 : size === 'md' ? 32 : 26;
  return (
    <button
      {...rest}
      type={type}
      class={cx('k-ibtn', `k-ibtn--${size}`, `tone-${tone}`, hud && 'k-hud', cls as string)}
      aria-label={count ? `${label} (${count})` : label}
      title={label}
      onClick={clickWithSound(sound, onClick)}
    >
      <span class="k-ibtn__face">
        <Icon name={icon} size={iconSize} mono={mono} />
      </span>
      {count ? <Badge count={count} class="k-ibtn__badge" /> : dot ? <Badge variant="dot" class="k-ibtn__badge" /> : null}
    </button>
  );
}

export interface NavButtonProps extends NativeButton {
  icon: IconName;
  label: string;
  selected?: boolean;
  count?: number;
  dot?: boolean;
  tone?: Tone;
  onClick?: (e: TargetedMouseEvent<HTMLButtonElement>) => void;
}

/** Bottom-nav item: big colourful icon tile with a caption under it. */
export function NavButton({ icon, label, selected, count, dot, tone = 'paper', onClick, class: cls, type = 'button', ...rest }: NavButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      class={cx('k-nav', selected && 'is-selected', `tone-${selected ? 'berry' : tone}`, cls as string)}
      aria-current={selected ? 'page' : undefined}
      onClick={clickWithSound('tap', onClick)}
    >
      <span class="k-nav__tile">
        <Icon name={icon} size={38} />
        {count ? <Badge count={count} class="k-nav__badge" /> : dot ? <Badge variant="dot" class="k-nav__badge" /> : null}
      </span>
      <span class="k-nav__label">{label}</span>
    </button>
  );
}

export interface DockProps {
  children: ComponentChildren;
  /** Accessible name of the navigation landmark. */
  label?: string;
  class?: string;
}

/** HUD bar that holds NavButtons over the world (cream, white outline, lilac lip). */
export function Dock({ children, label = 'Menú principal', class: cls }: DockProps) {
  return (
    <nav class={cx('k-dock k-hud', cls)} aria-label={label}>
      {children}
    </nav>
  );
}

export interface ActionButtonProps extends NativeButton {
  icon: IconName;
  label: string;
  tone?: Tone;
  /** Gentle breathing pulse to draw the eye (off under reduced motion). */
  pulse?: boolean;
  onClick?: (e: TargetedMouseEvent<HTMLButtonElement>) => void;
}

/** Big round world action ("Hablar", "Recoger"): icon with its word inside. */
export function ActionButton({ icon, label, tone = 'berry', pulse, onClick, class: cls, type = 'button', ...rest }: ActionButtonProps) {
  return (
    <button {...rest} type={type} class={cx('k-act k-hud', `tone-${tone}`, pulse && 'is-pulse', cls as string)} onClick={clickWithSound('tap', onClick)}>
      <span class="k-act__face">
        <Icon name={icon} size={40} />
        <span class="k-act__label">{label}</span>
      </span>
    </button>
  );
}

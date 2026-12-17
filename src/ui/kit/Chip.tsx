import type { TargetedMouseEvent } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon, type IconName } from '../icons';
import { cx, formatNumber, useCountUp } from './motion';
import { uiSound } from './sound';
import type { Tone } from './Button';
import './chip.css';

export interface ChipProps {
  icon: IconName;
  /** Numbers count up/down when they change; strings show as is. */
  value: number | string;
  /** Accessible name, e.g. "Perlas". */
  label: string;
  tone?: Tone;
  size?: 'sm' | 'md' | 'lg';
  /** Over the world: white outline + lilac shadow. */
  hud?: boolean;
  /** RewardBurst target key: rewardBurst({ to: 'pearl' }) flies here. */
  fxTarget?: string;
  onClick?: (e: TargetedMouseEvent<HTMLElement>) => void;
  class?: string;
}

/** Currency / stat chip: big icon overlapping a cream pill with a puffy number. */
export function Chip({ icon, value, label, tone = 'paper', size = 'md', hud, fxTarget, onClick, class: cls }: ChipProps) {
  const isNum = typeof value === 'number';
  const shown = useCountUp(isNum ? value : 0);
  const prev = useRef(value);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (isNum && typeof prev.current === 'number' && value > prev.current) setBump((b) => b + 1);
    prev.current = value;
  }, [value]);
  const text = isNum ? formatNumber(shown) : value;
  const iconSize = size === 'lg' ? 40 : size === 'md' ? 34 : 26;
  const inner = (
    <>
      <span class={cx('k-chip__icon', bump > 0 && 'is-bump')} key={bump}>
        <Icon name={icon} size={iconSize} />
      </span>
      <span class="k-chip__value" aria-hidden="true">
        {text}
      </span>
      <span class="u-sr-only">{`${label}: ${isNum ? formatNumber(value) : value}`}</span>
    </>
  );
  const className = cx('k-chip', `k-chip--${size}`, `tone-${tone}`, hud && 'k-hud', onClick && 'is-button', cls);
  return onClick ? (
    <button
      type="button"
      class={className}
      data-fx-target={fxTarget}
      onClick={(e) => {
        uiSound('tap');
        onClick(e);
      }}
    >
      {inner}
    </button>
  ) : (
    <span class={className} data-fx-target={fxTarget} role="status" aria-live="polite">
      {inner}
    </span>
  );
}

export interface LevelChipProps {
  level: number;
  /** Progress to the next level, 0..1. */
  progress: number;
  hud?: boolean;
  fxTarget?: string;
  onClick?: (e: TargetedMouseEvent<HTMLElement>) => void;
  class?: string;
}

/** Level badge + XP bar in one HUD pill ("Nivel 4"). */
export function LevelChip({ level, progress, hud, fxTarget = 'xp', onClick, class: cls }: LevelChipProps) {
  const p = Math.max(0, Math.min(1, progress));
  const body = (
    <>
      <span class="k-lvl__badge">
        <span class="k-lvl__word" aria-hidden="true">
          Nv
        </span>
        <span class="k-lvl__num" aria-hidden="true">
          {level}
        </span>
      </span>
      <span class="k-lvl__bar" aria-hidden="true">
        <span class="k-lvl__fill" style={{ width: `${Math.max(p * 100, 6)}%` }} />
      </span>
      <span class="u-sr-only">{`Nivel ${level}, ${Math.round(p * 100)} % de experiencia`}</span>
    </>
  );
  const className = cx('k-lvl', hud && 'k-hud', cls);
  return onClick ? (
    <button
      type="button"
      class={className + ' is-button'}
      data-fx-target={fxTarget}
      onClick={(e) => {
        uiSound('tap');
        onClick(e);
      }}
    >
      {body}
    </button>
  ) : (
    <span class={className} data-fx-target={fxTarget}>
      {body}
    </span>
  );
}

export interface BadgeProps {
  /** count: number bubble (default) · dot: tiny "something new" dot · new: "Nuevo" tag. */
  variant?: 'count' | 'dot' | 'new';
  count?: number;
  /** Counts above this show as "max+" (default 99). */
  max?: number;
  /** Text for the "new" tag (default "Nuevo"). */
  text?: string;
  class?: string;
}

/** Count bubble, pulsing "new" dot or a washi-tape "Nuevo" tag. */
export function Badge({ variant = 'count', count = 0, max = 99, text = 'Nuevo', class: cls }: BadgeProps) {
  if (variant === 'dot') return <span class={cx('k-badge k-badge--dot', cls)} aria-label="Nuevo" role="img" />;
  if (variant === 'new') return <span class={cx('k-badge k-badge--new', cls)}>{text}</span>;
  if (!count) return null;
  return (
    <span class={cx('k-badge k-badge--count', cls)} aria-hidden="true">
      {count > max ? `${max}+` : count}
    </span>
  );
}

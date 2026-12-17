import type { ComponentChildren } from 'preact';
import { Icon, type IconName } from '../icons';
import type { Tone } from './Button';
import { cx } from './motion';
import './progress.css';

export interface Milestone {
  /** Position in the same units as value/max. */
  at: number;
  icon?: IconName;
  /** Short label for screen readers (e.g. "Caja"). */
  label?: string;
}

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: Tone;
  size?: 'sm' | 'md' | 'lg';
  /** Title above the bar, left. */
  label?: string;
  /** Text above the bar, right. true = "value/max". */
  valueText?: string | true;
  milestones?: Milestone[];
  /** Accessible name when there is no visible label. */
  ariaLabel?: string;
  class?: string;
}

/** Chunky sunken track with a glossy fill; optional milestone stops with icons. */
export function ProgressBar({ value, max = 1, tone = 'leaf', size = 'md', label, valueText, milestones, ariaLabel, class: cls }: ProgressBarProps) {
  const p = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const vt = valueText === true ? `${Math.round(value)}/${Math.round(max)}` : valueText;
  return (
    <div class={cx('k-prog', `k-prog--${size}`, `tone-${tone}`, milestones?.length && 'has-marks', cls)}>
      {(label || vt) && (
        <div class="k-prog__top">
          {label && <span class="k-prog__label">{label}</span>}
          {vt && <span class="k-prog__value">{vt}</span>}
        </div>
      )}
      <div
        class="k-prog__track"
        role="progressbar"
        aria-label={label ?? ariaLabel}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(value, max)}
        aria-valuetext={vt}
      >
        <div class="k-prog__fill" style={{ width: `${p * 100}%` }}>
          <span class="k-prog__shine" />
        </div>
        {milestones?.map((m) => {
          const at = max > 0 ? Math.max(0, Math.min(1, m.at / max)) : 0;
          const reached = value >= m.at;
          return (
            <span key={m.at} class={cx('k-prog__mark', reached && 'is-reached')} style={{ left: `${at * 100}%` }} title={m.label}>
              {m.icon ? <Icon name={m.icon} size={size === 'lg' ? 30 : 26} /> : <i />}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export interface RingProps {
  value: number;
  max?: number;
  /** Outer size in px. */
  size?: number;
  /** Stroke thickness in px. */
  thickness?: number;
  tone?: Tone;
  /** Centre content (an icon, "3/5"…). */
  children?: ComponentChildren;
  ariaLabel?: string;
  class?: string;
}

/** Circular progress with a soft track and rounded cap. */
export function Ring({ value, max = 1, size = 72, thickness = 9, tone = 'leaf', children, ariaLabel, class: cls }: RingProps) {
  const p = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const r = (size - thickness) / 2 - 1;
  const c = 2 * Math.PI * r;
  return (
    <div
      class={cx('k-ring', `tone-${tone}`, cls)}
      style={{ width: `${size}px`, height: `${size}px` }}
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle class="k-ring__track" cx={size / 2} cy={size / 2} r={r} stroke-width={thickness} fill="none" />
        <circle
          class="k-ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke-width={thickness}
          fill="none"
          stroke-dasharray={`${c} ${c}`}
          stroke-dashoffset={c * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div class="k-ring__center">{children}</div>
    </div>
  );
}

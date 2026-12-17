import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { Icon, type IconName } from '../icons';
import { IconButton } from './Button';
import { Sheet } from './Sheet';
import { cx, formatNumber } from './motion';
import { uiSound } from './sound';
import './form.css';

/* ── Toggle ──────────────────────────────────────────────────────────────── */
export interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
  icon?: IconName;
  disabled?: boolean;
  class?: string;
}

/** Whole row is the switch (role="switch"): label on the left, chunky track on the right. */
export function Toggle({ checked, onChange, label, hint, icon, disabled, class: cls }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      class={cx('k-toggle', checked && 'is-on', cls)}
      onClick={() => {
        uiSound('toggle');
        onChange(!checked);
      }}
    >
      {icon && <Icon name={icon} size={30} class="k-toggle__icon" />}
      <span class="k-toggle__text">
        <span class="k-toggle__label">{label}</span>
        {hint && <span class="k-toggle__hint">{hint}</span>}
      </span>
      <span class="k-toggle__track" aria-hidden="true">
        <span class="k-toggle__thumb">
          <Icon name={checked ? 'check' : 'close'} size={16} mono />
        </span>
      </span>
    </button>
  );
}

/* ── Stepper ─────────────────────────────────────────────────────────────── */
export interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  /** How the value reads, e.g. (n) => `${n} min`. */
  format?: (n: number) => string;
  disabled?: boolean;
  class?: string;
}

/** − value + with big round buttons. */
export function Stepper({ value, onChange, min = 0, max = 99, step = 1, label, format, disabled, class: cls }: StepperProps) {
  const id = useId();
  const set = (n: number) => onChange(Math.max(min, Math.min(max, n)));
  const text = format ? format(value) : formatNumber(value);
  return (
    <div class={cx('k-stepper', cls)} role="group" aria-labelledby={`${id}-l`}>
      <span class="k-field__label" id={`${id}-l`}>
        {label}
      </span>
      <div class="k-stepper__row">
        <IconButton icon="minus" label={`Menos ${label}`} size="sm" mono disabled={disabled || value <= min} onClick={() => set(value - step)} />
        <output class="k-stepper__value" aria-live="polite">
          {text}
        </output>
        <IconButton icon="plus" label={`Más ${label}`} size="sm" tone="leaf" mono disabled={disabled || value >= max} onClick={() => set(value + step)} />
      </div>
    </div>
  );
}

/* ── Slider ──────────────────────────────────────────────────────────────── */
export interface SliderProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  iconMin?: IconName;
  iconMax?: IconName;
  /** Shown on the right of the label, e.g. (v) => `${Math.round(v * 100)} %`. */
  format?: (v: number) => string;
  disabled?: boolean;
  class?: string;
}

/** Native range input (keyboard + screen readers for free) dressed as a chunky track. */
export function Slider({ value, onChange, min = 0, max = 1, step = 0.05, label, iconMin, iconMax, format, disabled, class: cls }: SliderProps) {
  const id = useId();
  const p = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div class={cx('k-slider', disabled && 'is-disabled', cls)}>
      <div class="k-field__top">
        <label class="k-field__label" for={id}>
          {label}
        </label>
        {format && <span class="k-field__value">{format(value)}</span>}
      </div>
      <div class="k-slider__row">
        {iconMin && <Icon name={iconMin} size={28} />}
        <input
          id={id}
          class="k-slider__input"
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-valuetext={format ? format(value) : undefined}
          style={{ '--p': `${p}%` } as Record<string, string>}
          onInput={(e) => onChange(Number(e.currentTarget.value))}
          onChange={() => uiSound('tap')}
        />
        {iconMax && <Icon name={iconMax} size={28} />}
      </div>
    </div>
  );
}

/* ── TextField ───────────────────────────────────────────────────────────── */
export interface TextFieldProps {
  label: string;
  value: string;
  onInput: (value: string) => void;
  placeholder?: string;
  hint?: string;
  /** Error text (also marks the field invalid). */
  error?: string;
  icon?: IconName;
  type?: 'text' | 'search' | 'number' | 'password' | 'tel';
  inputMode?: 'text' | 'numeric' | 'decimal' | 'search' | 'tel' | 'none';
  maxLength?: number;
  /** Shows "12/40" under the field (needs maxLength). */
  showCount?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
  name?: string;
  autoComplete?: string;
  /** Called on Enter. */
  onEnter?: () => void;
  class?: string;
}

/** Big sunken text field (font >= 17 px so iOS never zooms in). */
export function TextField({ label, value, onInput, placeholder, hint, error, icon, type = 'text', inputMode, maxLength, showCount, autoFocus, disabled, name, autoComplete = 'off', onEnter, class: cls }: TextFieldProps) {
  const id = useId();
  const describedBy = error || hint ? `${id}-d` : undefined;
  return (
    <div class={cx('k-field', error && 'is-error', disabled && 'is-disabled', cls)}>
      <label class="k-field__label" for={id}>
        {label}
      </label>
      <div class="k-field__box">
        {icon && <Icon name={icon} size={26} class="k-field__icon" />}
        <input
          id={id}
          class="k-field__input"
          type={type as 'text'}
          name={name}
          inputMode={inputMode}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          autoFocus={autoFocus}
          disabled={disabled}
          autoComplete={autoComplete}
          autoCapitalize="sentences"
          spellcheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onInput={(e) => onInput(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onEnter) {
              e.preventDefault();
              onEnter();
            }
          }}
        />
      </div>
      {(error || hint || (showCount && maxLength)) && (
        <div class="k-field__under">
          {(error || hint) && (
            <span id={`${id}-d`} class={error ? 'k-field__error' : 'k-field__hint'}>
              {error && <Icon name="info" size={18} mono />}
              {error || hint}
            </span>
          )}
          {showCount && maxLength ? (
            <span class="k-field__count" aria-hidden="true">
              {value.length}/{maxLength}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

/* ── Select ──────────────────────────────────────────────────────────────── */
export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  icon?: IconName;
  hint?: string;
  disabled?: boolean;
}

export interface SelectProps<T extends string = string> {
  label: string;
  value: T | null;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  /** Title of the option sheet (defaults to the label). */
  sheetTitle?: string;
  hint?: string;
  disabled?: boolean;
  /** Extra content under the options inside the sheet. */
  footer?: ComponentChildren;
  class?: string;
}

/** Field-looking button that opens a big touch-friendly option list (never a native dropdown). */
export function Select<T extends string>({ label, value, options, onChange, placeholder = 'Elige una opción', sheetTitle, hint, disabled, footer, class: cls }: SelectProps<T>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) ?? null;
  return (
    <div class={cx('k-field k-select', disabled && 'is-disabled', cls)}>
      <span class="k-field__label" id={`${id}-l`}>
        {label}
      </span>
      <button
        type="button"
        class="k-field__box k-select__btn"
        aria-haspopup="dialog"
        aria-labelledby={`${id}-l ${id}-v`}
        disabled={disabled}
        onClick={() => {
          uiSound('tap');
          setOpen(true);
        }}
      >
        {current?.icon && <Icon name={current.icon} size={28} class="k-field__icon" />}
        <span id={`${id}-v`} class={cx('k-select__value', !current && 'is-placeholder')}>
          {current ? current.label : placeholder}
        </span>
        <Icon name="down" size={24} mono class="k-select__chev" />
      </button>
      {hint && <span class="k-field__hint">{hint}</span>}
      <Sheet open={open} onClose={() => setOpen(false)} title={sheetTitle ?? label} size="sm" initialFocus='[aria-checked="true"]'>
        <div class="k-select__list" role="radiogroup" aria-label={sheetTitle ?? label}>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={o.disabled}
                class={cx('k-select__opt', on && 'is-on')}
                onClick={() => {
                  uiSound('tap');
                  onChange(o.value);
                  setOpen(false);
                }}
              >
                {o.icon && (
                  <span class="k-select__opticon">
                    <Icon name={o.icon} size={32} />
                  </span>
                )}
                <span class="k-select__opttext">
                  <span class="k-select__optlabel">{o.label}</span>
                  {o.hint && <span class="k-select__opthint">{o.hint}</span>}
                </span>
                <span class="k-select__check" aria-hidden="true">
                  {on && <Icon name="check" size={20} mono />}
                </span>
              </button>
            );
          })}
        </div>
        {footer}
      </Sheet>
    </div>
  );
}

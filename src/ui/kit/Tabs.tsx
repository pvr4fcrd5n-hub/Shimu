import type { TargetedKeyboardEvent } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { Icon, type IconName } from '../icons';
import { Badge } from './Chip';
import type { Tone } from './Button';
import { cx } from './motion';
import { uiSound } from './sound';
import './tabs.css';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: IconName;
  /** Count badge. */
  count?: number;
  dot?: boolean;
  disabled?: boolean;
}

/** Arrow/Home/End roving focus shared by Tabs and Segmented. */
function rovingKeys<T extends string>(e: TargetedKeyboardEvent<HTMLElement>, ids: T[], current: T, pick: (id: T) => void, root: HTMLElement | null) {
  const i = ids.indexOf(current);
  let n = -1;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % ids.length;
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + ids.length) % ids.length;
  else if (e.key === 'Home') n = 0;
  else if (e.key === 'End') n = ids.length - 1;
  if (n < 0) return;
  e.preventDefault();
  pick(ids[n]);
  root?.querySelectorAll<HTMLElement>('[data-rove]')[n]?.focus();
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Accessible name of the tab list. */
  label: string;
  tone?: Tone;
  /** Prefix for ids: tab = `${idBase}-tab-${id}`, panel = `${idBase}-panel-${id}`. */
  idBase?: string;
  class?: string;
}

/** Washi-tape tabs: the selected one is a lifted, tilted strip of colour. */
export function Tabs<T extends string>({ items, value, onChange, label, tone = 'berry', idBase, class: cls }: TabsProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = items.filter((t) => !t.disabled).map((t) => t.id);
  const pick = (id: T) => {
    if (id !== value) {
      uiSound('tap');
      onChange(id);
    }
  };
  // A strip wider than the screen scrolls sideways: keep the chosen tab in view (also when a screen
  // opens on a tab that is off to the side), moving only the strip itself.
  useLayoutEffect(() => {
    const root = ref.current;
    const el = root?.querySelector<HTMLElement>('.k-tab.is-on');
    if (!root || !el || root.scrollWidth <= root.clientWidth + 1) return;
    const box = root.getBoundingClientRect(), r = el.getBoundingClientRect(), pad = 14;
    if (r.left - pad < box.left) root.scrollLeft += r.left - pad - box.left;
    else if (r.right + pad > box.right) root.scrollLeft += r.right + pad - box.right;
  }, [value, items.length]);
  return (
    <div ref={ref} class={cx('k-tabs u-no-scrollbar', `tone-${tone}`, cls)} role="tablist" aria-label={label}>
      {items.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            data-rove=""
            id={idBase ? `${idBase}-tab-${t.id}` : undefined}
            aria-controls={idBase ? `${idBase}-panel-${t.id}` : undefined}
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            disabled={t.disabled}
            class={cx('k-tab', on && 'is-on')}
            onClick={() => pick(t.id)}
            onKeyDown={(e) => rovingKeys(e, enabled, value, pick, ref.current)}
          >
            {t.icon && <Icon name={t.icon} size={26} />}
            <span class="k-tab__label">{t.label}</span>
            {t.count ? <Badge count={t.count} class="k-tab__badge" /> : t.dot ? <Badge variant="dot" class="k-tab__badge" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  icon?: IconName;
}

export interface SegmentedProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the group. */
  label: string;
  size?: 'sm' | 'md';
  block?: boolean;
  class?: string;
}

/** Pill switcher with a sliding cream thumb (2–4 short options). */
export function Segmented<T extends string>({ options, value, onChange, label, size = 'md', block, class: cls }: SegmentedProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const pick = (v: T) => {
    if (v !== value) {
      uiSound('toggle');
      onChange(v);
    }
  };
  return (
    <div
      ref={ref}
      class={cx('k-seg', `k-seg--${size}`, block && 'k-seg--block', cls)}
      role="radiogroup"
      aria-label={label}
      style={{ '--n': options.length, '--i': idx } as Record<string, number>}
    >
      <span class="k-seg__thumb" aria-hidden="true" />
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            data-rove=""
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            class={cx('k-seg__opt', on && 'is-on')}
            onClick={() => pick(o.value)}
            onKeyDown={(e) =>
              rovingKeys(
                e,
                options.map((x) => x.value),
                value,
                pick,
                ref.current,
              )
            }
          >
            {o.icon && <Icon name={o.icon} size={24} />}
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

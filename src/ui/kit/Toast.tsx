import { useEffect, useState } from 'preact/hooks';
import { Icon, type IconName } from '../icons';
import type { Tone } from './Button';
import { cx, prefersReducedMotion } from './motion';
import { uiSound, type UiSoundName } from './sound';
import './toast.css';

export interface ToastOptions {
  text: string;
  icon?: IconName;
  tone?: Tone;
  /** ms on screen (default 2800; 0 = until tapped). */
  duration?: number;
  /** Sound to play (default none). */
  sound?: UiSoundName;
  /** Re-using an id replaces that toast instead of stacking a new one. */
  id?: string;
}

interface ToastItem extends Required<Pick<ToastOptions, 'text' | 'id'>> {
  icon?: IconName;
  tone: Tone;
  closing: boolean;
}

const MAX = 3;
let items: ToastItem[] = [];
let seq = 0;
const listeners = new Set<(list: ToastItem[]) => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function emit() {
  for (const l of listeners) l(items);
}

function schedule(id: string, ms: number, fn: () => void) {
  const old = timers.get(id);
  if (old) clearTimeout(old);
  timers.set(
    id,
    setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms),
  );
}

/** Show a short message. Returns its id. toast('¡Guardado!') or toast({ text, icon, tone }). */
export function toast(input: string | ToastOptions): string {
  const o: ToastOptions = typeof input === 'string' ? { text: input } : input;
  const id = o.id ?? `t${++seq}`;
  const item: ToastItem = { id, text: o.text, icon: o.icon, tone: o.tone ?? 'paper', closing: false };
  const at = items.findIndex((t) => t.id === id);
  items = at >= 0 ? items.map((t, i) => (i === at ? item : t)) : [...items, item];
  // keep at most MAX visible: retire the oldest
  const live = items.filter((t) => !t.closing);
  if (live.length > MAX) dismissToast(live[0].id);
  if (o.sound) uiSound(o.sound);
  emit();
  const d = o.duration ?? 2800;
  if (d > 0) schedule(id, d, () => dismissToast(id));
  return id;
}

/** Close a toast early (plays its exit animation). */
export function dismissToast(id: string): void {
  if (!items.some((t) => t.id === id && !t.closing)) return;
  items = items.map((t) => (t.id === id ? { ...t, closing: true } : t));
  emit();
  schedule(id, prefersReducedMotion() ? 0 : 220, () => {
    items = items.filter((t) => t.id !== id);
    emit();
  });
}

export interface ToastHostProps {
  /** Where toasts appear (default top, under the HUD's top row). */
  position?: 'top' | 'bottom';
}

/** Mount once near the app root. Renders toasts from toast(). */
export function ToastHost({ position = 'top' }: ToastHostProps) {
  const [list, setList] = useState<ToastItem[]>(items);
  useEffect(() => {
    listeners.add(setList);
    setList(items);
    return () => {
      listeners.delete(setList);
    };
  }, []);
  return (
    <div class={cx('k-toasts', `k-toasts--${position}`)} role="status" aria-live="polite">
      {list.map((t) => (
        <button key={t.id} type="button" class={cx('k-toast', `tone-${t.tone}`, t.closing && 'is-closing')} onClick={() => dismissToast(t.id)}>
          {t.icon && (
            <span class="k-toast__icon">
              <Icon name={t.icon} size={30} />
            </span>
          )}
          <span class="k-toast__text">{t.text}</span>
        </button>
      ))}
    </div>
  );
}

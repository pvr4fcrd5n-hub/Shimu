import { createPortal, type ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { Icon, type IconName } from '../icons';
import { Button, IconButton, type ButtonVariant, type Tone } from './Button';
import { cx, DUR, usePresence } from './motion';
import { uiSound } from './sound';
import './sheet.css';

/* ── Modal stack: Escape and Tab only act on the top-most sheet ─────────────── */
interface StackEntry {
  el: HTMLElement;
  close: () => void;
  dismissible: boolean;
}
const stack: StackEntry[] = [];
let listening = false;
let scrollLocks = 0;
let savedOverflow = '';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function onDocKey(e: KeyboardEvent) {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (e.key === 'Escape') {
    if (top.dismissible) {
      e.preventDefault();
      top.close();
    }
    return;
  }
  if (e.key !== 'Tab') return;
  const items = Array.from(top.el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null || n === document.activeElement);
  if (!items.length) {
    e.preventDefault();
    top.el.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement as HTMLElement | null;
  if (!active || !top.el.contains(active)) {
    e.preventDefault();
    first.focus();
  } else if (e.shiftKey && active === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}

function lockScroll(delta: 1 | -1) {
  if (typeof document === 'undefined') return;
  if (delta > 0 && scrollLocks++ === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  } else if (delta < 0 && --scrollLocks === 0) {
    document.body.style.overflow = savedOverflow;
  }
}

/** Shared modal behaviour: stack registration, focus in/out, scroll lock, sounds. */
function useModal(active: boolean, ref: { current: HTMLElement | null }, onClose: () => void, dismissible: boolean, initialFocus?: string) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!active) return;
    const el = ref.current;
    if (!el) return;
    const prev = document.activeElement as HTMLElement | null;
    const entry: StackEntry = { el, close: () => closeRef.current(), dismissible };
    stack.push(entry);
    if (!listening) {
      document.addEventListener('keydown', onDocKey);
      listening = true;
    }
    lockScroll(1);
    uiSound('open');
    const raf = requestAnimationFrame(() => {
      const target = (initialFocus && el.querySelector<HTMLElement>(initialFocus)) || el.querySelector<HTMLElement>('[data-autofocus]') || el;
      target.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(raf);
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
      if (!stack.length && listening) {
        document.removeEventListener('keydown', onDocKey);
        listening = false;
      }
      lockScroll(-1);
      uiSound('close');
      if (prev && prev.isConnected && typeof prev.focus === 'function') prev.focus({ preventScroll: true });
    };
  }, [active]);
}

export interface SheetProps {
  open: boolean;
  /** Called on Escape, scrim tap or the close button (when dismissible). */
  onClose: () => void;
  title?: string;
  icon?: IconName;
  iconTone?: Tone;
  children?: ComponentChildren;
  /** Sticky action area at the bottom. */
  footer?: ComponentChildren;
  /** Width on wide screens: sm 420 · md 560 · lg 760. */
  size?: 'sm' | 'md' | 'lg';
  /** false = no Escape/scrim/close button (the content must offer a way out). */
  dismissible?: boolean;
  hideClose?: boolean;
  /** CSS selector of the element to focus first (else [data-autofocus], else the sheet). */
  initialFocus?: string;
  /** Accessible name when there is no visible title. */
  label?: string;
  class?: string;
}

/** Where modals mount: the app's overlay layer (same stacking context as toasts and effects) or the body. */
export function overlayRoot(): HTMLElement {
  return document.querySelector<HTMLElement>('[data-overlay-root]') ?? document.body;
}

/**
 * Modal: bottom sheet on narrow screens, centred dialog on wide ones. Scrim,
 * bouncy enter/exit, focus trap, Escape/scrim close, focus restored on close.
 * Rendered into the app's overlay layer when there is one (`[data-overlay-root]`, inside the app
 * root, so toasts and effects stay above it by the z tokens), otherwise into document.body.
 */
export function Sheet({ open, onClose, title, icon, iconTone = 'berry', children, footer, size = 'md', dismissible = true, hideClose, initialFocus, label, class: cls }: SheetProps) {
  const [mounted, phase] = usePresence(open, DUR.sheet);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useModal(open && mounted, ref, onClose, dismissible, initialFocus);
  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(
    <div class={cx('k-sheet-root', phase === 'in' ? 'is-in' : 'is-out')}>
      <div class="k-sheet__scrim" onClick={dismissible && phase === 'in' ? onClose : undefined} aria-hidden="true" />
      <div
        ref={ref}
        class={cx('k-sheet', `k-sheet--${size}`, cls)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? `${id}-t` : undefined}
        aria-label={title ? undefined : label}
        tabIndex={-1}
      >
        <span class="k-sheet__grip" aria-hidden="true" />
        {(title || (dismissible && !hideClose)) && (
          <header class={cx('k-sheet__head', !title && 'is-bare')}>
            {icon && (
              <span class={cx('k-sheet__medal', `tone-${iconTone}`)} aria-hidden="true">
                <Icon name={icon} size={32} />
              </span>
            )}
            {title && (
              <h2 class="k-sheet__title" id={`${id}-t`}>
                {title}
              </h2>
            )}
            {dismissible && !hideClose && <IconButton icon="close" label="Cerrar" size="sm" onClick={onClose} sound={false} class="k-sheet__close" />}
          </header>
        )}
        <div class="k-sheet__body u-scroll">{children}</div>
        {footer && <footer class="k-sheet__foot">{footer}</footer>}
      </div>
    </div>,
    overlayRoot(),
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: ComponentChildren;
  icon?: IconName;
  iconTone?: Tone;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Colour of the confirm button: 'warn' for destructive actions. */
  confirmVariant?: ButtonVariant;
  confirmIcon?: IconName;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** "¿Seguro?" dialog. Replaces window.confirm (never use that). */
export function ConfirmDialog({
  open,
  title,
  message,
  icon = 'info',
  iconTone = 'sky',
  confirmLabel = 'Sí',
  cancelLabel = 'No, volver',
  confirmVariant = 'primary',
  confirmIcon,
  busy,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Sheet open={open} onClose={onCancel} size="sm" hideClose label={title} initialFocus="[data-cancel]" class="k-confirm">
      <div class="k-confirm__inner">
        <span class={cx('k-confirm__medal', `tone-${iconTone}`)} aria-hidden="true">
          <Icon name={icon} size={52} />
        </span>
        <h2 class="k-confirm__title">{title}</h2>
        {message && <div class="k-confirm__msg">{message}</div>}
        <div class="k-confirm__actions">
          <Button variant="secondary" size="md" onClick={onCancel} data-cancel="" disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} size="md" icon={confirmIcon} onClick={onConfirm} busy={busy} sound="success">
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

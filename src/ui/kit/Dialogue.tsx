import { createPortal, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon, type IconName } from '../icons';
import { Button, IconButton, type ButtonVariant, type Tone } from './Button';
import { cx, prefersReducedMotion } from './motion';
import { uiSound } from './sound';
import './dialogue.css';

/* ── SpeechBubble ────────────────────────────────────────────────────────── */
export interface SpeechChoice<T extends string = string> {
  value: T;
  label: string;
  icon?: IconName;
  variant?: ButtonVariant;
  /** Shown but not usable now (e.g. "Regalar" when there is nothing to give). */
  disabled?: boolean;
  /** Small second line under the label when disabled (e.g. "Ya le diste uno hoy"). */
  hint?: string;
  /** A colour of its own (e.g. the violet of English). */
  class?: string;
}

export interface SpeechBubbleProps<T extends string = string> {
  /** Speaker name on the washi tag. */
  name: string;
  text: string;
  /** Tone of the name tag (each NPC can have its own). */
  tone?: Tone;
  /** Portrait (e.g. <AvatarFrame/>), shown at the left. */
  avatar?: ComponentChildren;
  /** Characters per second (default 40). */
  speed?: number;
  /** Answer buttons, shown when the text has finished typing. */
  choices?: SpeechChoice<T>[];
  onChoice?: (value: T) => void;
  /** A disabled choice was tapped (it shakes and plays the soft error sound; say why here). */
  onDisabledChoice?: (value: T) => void;
  /** Tap after the text is complete (no choices). */
  onNext?: () => void;
  /** Read aloud button (TTS lives in the app). */
  onSpeak?: () => void;
  /** Called once when the typewriter finishes. */
  onTyped?: () => void;
  class?: string;
}

const PAUSE = /[.,!?¡¿:;…]/;

/** NPC dialogue box: name tag, typewriter text (tap to skip), next arrow, optional choices. */
export function SpeechBubble<T extends string>({ name, text, tone = 'lilac', avatar, speed = 40, choices, onChoice, onDisabledChoice, onNext, onSpeak, onTyped, class: cls }: SpeechBubbleProps<T>) {
  const [n, setN] = useState(() => (prefersReducedMotion() ? text.length : 0));
  const typedRef = useRef(onTyped);
  typedRef.current = onTyped;
  const done = n >= text.length;
  const [shake, setShake] = useState<{ v: string; k: number } | null>(null);

  // the typing timer lives in a ref so a skip can stop it for good (no re-typing, no flicker)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (prefersReducedMotion()) {
      setN(text.length);
      return;
    }
    setN(0);
    let i = 0;
    const step = () => {
      i++;
      setN(i);
      if (i < text.length) timer.current = setTimeout(step, (1000 / speed) * (PAUSE.test(text[i - 1]) ? 6 : 1));
    };
    timer.current = setTimeout(step, 120);
    return () => clearTimeout(timer.current);
  }, [text, speed]);

  useEffect(() => {
    if (done) typedRef.current?.();
  }, [done, text]);

  const tapBody = () => {
    if (!done) {
      clearTimeout(timer.current);
      setN(text.length);
      return;
    }
    if (!choices?.length && onNext) {
      uiSound('tap');
      onNext();
    }
  };

  return (
    <div class={cx('k-say', `tone-${tone}`, avatar ? 'has-avatar' : false, cls)}>
      <div class="k-say__card" onClick={tapBody}>
        {avatar && <div class="k-say__avatar">{avatar}</div>}
        <span class="k-say__name">{name}</span>
        <p class="k-say__text" aria-hidden="true">
          {text.slice(0, n)}
          <span class="k-say__ghost">{text.slice(n)}</span>
        </p>
        <p class="u-sr-only" aria-live="polite">{`${name}: ${text}`}</p>
        <div class="k-say__tools" onClick={(e) => e.stopPropagation()}>
          {onSpeak && <IconButton icon="speaker" label="Escuchar" size="sm" onClick={onSpeak} />}
          {!choices?.length && (onNext || !done) && (
            <button type="button" class={cx('k-say__next', done && 'is-ready')} aria-label={done ? 'Siguiente' : 'Mostrar todo'} onClick={tapBody}>
              <Icon name="down" size={26} mono />
            </button>
          )}
        </div>
      </div>
      {done && choices?.length ? (
        <div class="k-say__choices">
          {choices.map((c, i) => (
            <Button
              size="md"
              variant={c.disabled ? 'secondary' : (c.variant ?? (i === 0 ? 'primary' : 'secondary'))}
              icon={c.icon}
              aria-disabled={c.disabled ? 'true' : undefined}
              class={cx('k-say__choice', c.class, c.disabled && 'is-disabled', shake?.v === c.value && 'is-shake')}
              key={shake?.v === c.value ? `${c.value}${shake.k}` : c.value}
              sound={c.disabled ? 'error' : undefined}
              onClick={() => {
                if (!c.disabled) onChoice?.(c.value);
                else {
                  setShake({ v: c.value, k: (shake?.k ?? 0) + 1 });
                  onDisabledChoice?.(c.value);
                }
              }}
              hud
            >
              {c.label}
              {c.disabled && c.hint ? <small class="k-say__hint">{c.hint}</small> : null}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ── Coachmark ───────────────────────────────────────────────────────────── */
export interface CoachmarkProps {
  open: boolean;
  /** Element (or CSS selector) to point at. */
  target: Element | string | null;
  text: string;
  title?: string;
  /** Preferred side; 'auto' picks the side with more room. */
  placement?: 'auto' | 'top' | 'bottom';
  onClose: () => void;
  closeLabel?: string;
  /** Dim everything except the target (default false: just a pulsing ring). */
  dim?: boolean;
}

type Geo = { r: DOMRect; side: 'top' | 'bottom' } | null;

/** Tip bubble with an arrow pointing at an element; a ring pulses around the target. */
export function Coachmark({ open, target, text, title, placement = 'auto', onClose, closeLabel = '¡Entendido!', dim }: CoachmarkProps) {
  const [geo, setGeo] = useState<Geo>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const [bw, setBw] = useState({ w: 300, h: 120 });

  useEffect(() => {
    if (!open) {
      setGeo(null);
      return;
    }
    let raf = 0;
    let last = '';
    const loop = () => {
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (el) {
        const r = el.getBoundingClientRect();
        const key = `${r.left|0},${r.top|0},${r.width|0},${r.height|0},${window.innerWidth},${window.innerHeight}`;
        if (key !== last) {
          last = key;
          const room = { top: r.top, bottom: window.innerHeight - r.bottom };
          const side = placement === 'auto' ? (room.bottom >= room.top ? 'bottom' : 'top') : placement;
          setGeo({ r, side });
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    uiSound('open');
    return () => cancelAnimationFrame(raf);
  }, [open, target, placement]);

  useLayoutEffect(() => {
    const b = bubble.current;
    if (b) {
      const w = b.offsetWidth;
      const h = b.offsetHeight;
      if (w !== bw.w || h !== bw.h) setBw({ w, h });
    }
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !geo || typeof document === 'undefined') return null;
  const { r, side } = geo;
  const vw = window.innerWidth;
  const margin = 12;
  const cxT = r.left + r.width / 2;
  const left = Math.max(margin, Math.min(vw - bw.w - margin, cxT - bw.w / 2));
  const arrowX = Math.max(26, Math.min(bw.w - 26, cxT - left));
  const top = side === 'bottom' ? r.bottom + 18 : r.top - 18 - bw.h;
  const pad = 8;

  return createPortal(
    <div class={cx('k-coach-root', dim && 'is-dim')}>
      <span
        class="k-coach__ring"
        style={{ left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` }}
        aria-hidden="true"
      />
      <div ref={bubble} class={cx('k-coach', `is-${side}`)} style={{ left: `${left}px`, top: `${top}px`, '--ax': `${arrowX}px` } as Record<string, string>} role="dialog" aria-label={title ?? text}>
        <span class="k-coach__lumi" aria-hidden="true">
          <Icon name="star" size={34} />
        </span>
        <div class="k-coach__body">
          {title && <strong class="k-coach__title">{title}</strong>}
          <p class="k-coach__text">{text}</p>
          <Button size="sm" variant="primary" onClick={onClose} data-autofocus="">
            {closeLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* Motion helpers shared by the kit. All of them respect reduced motion:
   the OS setting, overridden by <html data-motion="reduced|full">. */
import { useEffect, useRef, useState } from 'preact/hooks';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  const m = document.documentElement.dataset.motion;
  if (m === 'reduced') return true;
  if (m === 'full') return false;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Durations in ms, mirrored from tokens.css (JS needs them for unmount timing). */
export const DUR = { press: 120, small: 240, sheet: 380, celebrate: 620 } as const;

/** Animated number that counts from the previous value to the new one. */
export function useCountUp(value: number, durationMs: number = DUR.celebrate): number {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  useEffect(() => {
    const from = shownRef.current;
    if (from === value) return;
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      shownRef.current = value;
      setShown(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / durationMs);
      const e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(from + (value - from) * e);
      shownRef.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);
  return shown;
}

/**
 * Keeps something mounted while it animates out.
 * Returns [mounted, phase]: phase is 'in' while open, 'out' while closing.
 */
export function usePresence(open: boolean, exitMs: number): [boolean, 'in' | 'out'] {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (!mounted) return;
    const ms = prefersReducedMotion() ? 0 : exitMs;
    const t = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(t);
  }, [open]);
  return [open || mounted, open ? 'in' : 'out'];
}

/** True while the component is mounted (guards async callbacks). */
export function useMountedRef() {
  const ref = useRef(false);
  useEffect(() => {
    ref.current = true;
    return () => {
      ref.current = false;
    };
  }, []);
  return ref;
}

/** Format numbers the Mexican way (1,250). */
export function formatNumber(n: number): string {
  try {
    return n.toLocaleString('es-MX');
  } catch {
    return String(n);
  }
}

/** Join class names, skipping falsy ones. */
export function cx(...parts: Array<string | false | null | undefined | 0>): string {
  return parts.filter(Boolean).join(' ');
}

// iOS Safari only applies :active styles when a touch listener exists.
if (typeof document !== 'undefined') {
  document.addEventListener('touchstart', () => {}, { passive: true });
}

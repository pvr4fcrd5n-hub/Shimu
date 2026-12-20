/* What the three games share: the props of a round, timers that die with the component, screen width. */
import { useEffect, useRef, useState } from 'preact/hooks';

export interface RoundProps {
  level: number;
  /** A different number deals a different round. */
  seed: number;
  /** The round is won. */
  onWin(): void;
  /** The round is lost: nothing is taken away. `note` says how close it was. */
  onLose(note?: string): void;
}

/** `later(ms, fn)` runs once; everything pending is dropped when the component goes away. */
export function useTimers(): { later(ms: number, fn: () => void): void; clear(): void } {
  const ids = useRef<ReturnType<typeof setTimeout>[]>([]);
  const api = useRef({
    later(ms: number, fn: () => void): void { ids.current.push(setTimeout(fn, ms)); },
    clear(): void { ids.current.forEach(clearTimeout); ids.current = []; },
  });
  useEffect(() => api.current.clear, []);
  return api.current;
}

/** True on tablets and on phones held sideways (rows can be long). */
export function useWide(min = 620): boolean {
  const [wide, setWide] = useState(() => window.innerWidth >= min);
  useEffect(() => {
    const on = (): void => setWide(window.innerWidth >= min);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, [min]);
  return wide;
}

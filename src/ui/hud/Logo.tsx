/**
 * The Shimu logo drawn in type: chunky DynaPuff letters in palette colours, each one bobbing a
 * little out of step, with Lumi perched on the "i". Used on the title and the boot curtain.
 */
import { cx } from '../kit';
import { Lumi } from './Lumi';
import './logo.css';

const LETTERS: { ch: string; tone: string }[] = [
  { ch: 'S', tone: 'berry' },
  { ch: 'h', tone: 'peach' },
  { ch: 'i', tone: 'lilac' },
  { ch: 'm', tone: 'sky' },
  { ch: 'u', tone: 'leaf' },
];

export interface LogoProps {
  size?: 'md' | 'lg';
  class?: string;
  /** The letters can be touched (the title, `SingingLogo`): their names for a screen reader, and which one hops. */
  touch?: (i: number) => void;
  names?: string[];
  hop?: { i: number; k: number } | null;
}

export function Logo({ size = 'lg', class: cls, touch, names, hop }: LogoProps) {
  return (
    <h1 class={cx('logo', `logo--${size}`, cls)} aria-label={touch ? undefined : 'Shimu'}>
      {LETTERS.map((l, i) => { const letter = (
        <span key={i} class={`logo__l logo__l--${l.tone}`} style={{ '--i': i } as Record<string, number>} aria-hidden="true">
          {l.ch === 'i' ? <><span class="logo__dotless">ı</span><Lumi size={size === 'lg' ? 60 : 44} class="logo__lumi" /></> : l.ch}
        </span>
      ); return !touch ? letter : <button type="button" key={hop?.i === i ? `${i}-${hop.k}` : i} class={cx('logo__key', hop?.i === i && 'is-hop')} style={{ '--i': i } as Record<string, number>} aria-label={`${l.ch}, ${names?.[i] ?? ''}`} onClick={() => touch(i)}>{letter}</button>; })}
    </h1>
  );
}

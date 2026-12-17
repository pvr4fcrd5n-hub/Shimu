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

export function Logo({ size = 'lg', class: cls }: { size?: 'md' | 'lg'; class?: string }) {
  return (
    <h1 class={cx('logo', `logo--${size}`, cls)} aria-label="Shimu">
      {LETTERS.map((l, i) => (
        <span key={i} class={`logo__l logo__l--${l.tone}`} style={{ '--i': i } as Record<string, number>} aria-hidden="true">
          {l.ch === 'i' ? <><span class="logo__dotless">ı</span><Lumi size={size === 'lg' ? 60 : 44} class="logo__lumi" /></> : l.ch}
        </span>
      ))}
    </h1>
  );
}

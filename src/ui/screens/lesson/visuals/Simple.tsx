/** The plain visuals: a big emoji, a word or sum in display type, an icon of the app. */
import { Icon, isIconName } from '../../../kit';

export function EmojiVisual({ value, px }: { value: string; px: number }) {
  return <span class="s-lv-emoji" style={{ fontSize: `${Math.round(px * 0.72)}px` }} role="img" aria-label={value}>{value}</span>;
}

export function TextVisual({ value, px }: { value: string; px: number }) {
  const len = [...value].length;
  // long texts get smaller type so a sum like "12 × 11 = ___" never overflows its card
  const fs = Math.round(Math.max(18, Math.min(px * 0.4, (px * 3.2) / Math.max(4, len))));
  // ...and on a phone it stays in one line inside its card ("Who? Where? When?")
  return <span class="s-lv-text t-num" style={`--fs: ${fs}px; --line: calc((100vw - 104px) / ${(Math.max(4, len) * 0.56).toFixed(2)})`}>{value}</span>;
}

export function IconVisual({ id, px }: { id: string; px: number }) {
  const name = isIconName(id) ? id : id.replace(/^subject_/, '');
  return <span class="s-lv-icon"><Icon name={name} size={Math.round(px * 0.8)} /></span>;
}

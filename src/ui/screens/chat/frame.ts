/** Where the two of them stand while they chat: what the bubbles and the answers cover. The same for the whole chat, so that the camera is still. */
import type { ViewInsets } from '../../../engine/api';

/** Upright: the friend's bubble above and the answers below. Wide: both in a column at the right. */
export function chatInsets(w: number, h: number): Partial<ViewInsets> {
  if (w > h * 1.1) return { close: true, top: Math.round(Math.min(84, h * 0.16)), right: Math.round(Math.min(560, w * 0.48)), bottom: 14 };
  const small = h < 640;
  return { close: true, top: Math.round(small ? 216 : Math.min(330, 90 + h * 0.17)), bottom: Math.round(small ? h * 0.37 : Math.min(390, h * 0.34)) };
}

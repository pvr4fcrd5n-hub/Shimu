/**
 * The floating joystick the world reports while the kid drags (`ui.stick`, canvas px). Purely
 * visual: the engine reads the finger itself. Soft ring + a thumb that follows the drag.
 */
import { useUi } from '../app/context';

const RING = 128;
const REACH = 40;

export function Joystick() {
  const stick = useUi(s => s.stick);
  if (!stick) return null;
  const len = Math.hypot(stick.dx, stick.dy);
  const k = len > REACH ? REACH / len : 1;
  const tx = stick.dx * k, ty = stick.dy * k;
  return (
    <div class="h-stick" style={{ left: `${stick.x - RING / 2}px`, top: `${stick.y - RING / 2}px`, width: `${RING}px`, height: `${RING}px` }} aria-hidden="true">
      <span class="h-stick__ring" />
      <span class="h-stick__dot h-stick__dot--n" />
      <span class="h-stick__dot h-stick__dot--e" />
      <span class="h-stick__dot h-stick__dot--s" />
      <span class="h-stick__dot h-stick__dot--w" />
      <span class="h-stick__thumb" style={{ transform: `translate(${tx}px, ${ty}px)` }} />
    </div>
  );
}

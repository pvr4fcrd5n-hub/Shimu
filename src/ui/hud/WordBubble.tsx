/**
 * Ambient English: when the kid taps a labelled thing (or picks up a find), its English word pops
 * up big with the Spanish name under it. The speaker repeats it. Hides after 3.5 s.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { IconButton, cx, usePresence } from '../kit';
import { useApp, useUi } from '../app/context';

const SHOW_MS = 3500;

export function WordBubble() {
  const app = useApp();
  const word = useUi(s => s.word);
  const [shown, setShown] = useState(word);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const arm = (): void => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), SHOW_MS);
  };

  useEffect(() => {
    if (!word) { setOpen(false); return; }
    setShown(word);
    setOpen(true);
    arm();
  }, [word?.id]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const [mounted, phase] = usePresence(open, 240);
  if (!mounted || !shown) return null;
  return (
    <div class={cx('h-word k-hud', phase === 'out' && 'is-out')} key={shown.id} role="status" aria-live="polite">
      <span class="h-word__flag" aria-hidden="true">English</span>
      <div class="h-word__text">
        <p class="h-word__en" lang="en">{shown.en}</p>
        <p class="h-word__es">{shown.es}</p>
      </div>
      <IconButton icon="speaker" label={`Escuchar “${shown.en}”`} tone="sky" size="md" onClick={() => { app.say(shown.en, 'en'); arm(); }} />
    </div>
  );
}

/**
 * Lumi's welcome, the first time a player lands on the island (once per player: the story beat
 * 'intro', which also sets `story.introDone`). Three short bubbles: who Lumi is, "tu día está
 * aquí", then Lumi points at Mi día. A tap anywhere goes on; "Saltar" (or back / Escape) ends it.
 * While it is open the next-step card and the celebration moments wait (`setWelcomeOpen`).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button, SpeechBubble, cx } from '../kit';
import { useApp, useProfile, useUi } from '../app/context';
import { Lumi, type LumiMood } from './Lumi';
import { WIDE, setWelcomeOpen, useMedia } from './util';
import './welcome.css';

interface Bubble { text: string; mood: LumiMood }

function bubbles(name: string): Bubble[] {
  return [
    { text: `¡Hola, ${name}! Soy Lumi, la estrellita de la isla. ¡Te voy a ayudar!`, mood: 'cheer' },
    { text: 'Tu día está aquí: tus tareas, tus aventuras y un regalo cada día.', mood: 'happy' },
    { text: 'Toca Mi día para empezar.', mood: 'cheer' },
  ];
}

/** Where the dock and its first button (Mi día) are, so the bubble sits above them. */
function useDockGeo(on: boolean): { dockTop: number; btn: DOMRect | null } {
  const [geo, setGeo] = useState<{ dockTop: number; btn: DOMRect | null }>({ dockTop: 0, btn: null });
  useLayoutEffect(() => {
    if (!on) return;
    let raf = 0;
    let last = '';
    const loop = (): void => {
      const dock = document.querySelector('.k-hudlayer__dock');
      const btn = dock?.querySelector('.k-nav') ?? null;
      const d = dock?.getBoundingClientRect();
      const b = btn?.getBoundingClientRect() ?? null;
      const key = `${(d?.top ?? 0) | 0},${b ? `${b.left | 0},${b.top | 0},${b.width | 0}` : ''},${window.innerWidth},${window.innerHeight}`;
      if (key !== last) {
        last = key;
        setGeo({ dockTop: d ? d.top : window.innerHeight, btn: b });
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return geo;
}

export function Welcome() {
  const app = useApp();
  const profile = useProfile();
  const calm = useUi(s => s.curtain === null && s.worldReady && s.stack.length === 0);
  const [step, setStep] = useState(0);
  const show = !!profile && !profile.story.introDone && calm;
  const geo = useDockGeo(show);
  const wide = useMedia(WIDE);
  const ended = useRef(false);

  // other layers wait while Lumi talks
  useEffect(() => { setWelcomeOpen(show); }, [show]);
  useEffect(() => () => setWelcomeOpen(false), []);

  const finish = (then?: () => void): void => {
    if (ended.current) return;
    ended.current = true;
    app.ok(app.actions.setBeat('intro'));
    then?.();
  };
  // a new player (switch) gets a fresh welcome
  useEffect(() => { ended.current = false; setStep(0); }, [profile?.id]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') finish(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show]);

  if (!show || !profile) return null;
  const list = bubbles(profile.name);
  const b = list[Math.min(step, list.length - 1)];
  const last = step >= list.length - 1;
  const next = (): void => { if (last) return; setStep(s => s + 1); };
  const openDay = (): void => finish(() => app.ui.open('quests', {}));
  const bottom = Math.max(12, window.innerHeight - geo.dockTop + 18);

  return (
    <div class="h-welcome" role="dialog" aria-label="Lumi te da la bienvenida" onClick={next}>
      <div class="h-welcome__talk" style={{ bottom: `${bottom}px` }}>
        <Lumi mood={b.mood} size={wide ? 132 : 108} glow class="h-welcome__lumi" key={`l${step}`} />
        {/* the bubble handles its own taps (finish typing, then next) */}
        <div class="h-welcome__say" onClick={e => e.stopPropagation()}>
        <SpeechBubble
          key={`s${step}`}
          name="Lumi"
          tone="honey"
          text={b.text}
          speed={34}
          onNext={last ? undefined : next}
          onSpeak={() => app.say(b.text)}
          choices={last ? [{ value: 'go', label: 'Abrir Mi día', icon: 'quests' }] : undefined}
          onChoice={openDay}
        />
        </div>
        <div class="h-welcome__foot">
          <span class="h-welcome__dots" aria-hidden="true">
            {list.map((_, i) => <i key={i} class={cx(i === step && 'is-on')} />)}
          </span>
          <Button variant="secondary" size="sm" hud class="h-welcome__skip" onClick={e => { e.stopPropagation(); finish(); }}>Saltar</Button>
        </div>
      </div>
      {last && geo.btn && (
        <button type="button" class="h-welcome__ring" aria-label="Mi día"
          style={{ left: `${geo.btn.left - 8}px`, top: `${geo.btn.top - 8}px`, width: `${geo.btn.width + 16}px`, height: `${geo.btn.height + 16}px` }}
          onClick={e => { e.stopPropagation(); openDay(); }} />
      )}
    </div>
  );
}

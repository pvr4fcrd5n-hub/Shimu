/**
 * El secreto del Faro on the HUD: the round button with the colours home so far (it opens the notebook),
 * the ribbon with what to do now, Lumi's few words while a step is being done, and the ring of standing still.
 */
import { campaignNow, type StoryNow } from '../../core/selectors';
import { useApp, useProfileId, useSave, useUi } from '../app/context';
import { Icon, cx, uiSound } from '../kit';
import { Face, SPARKS, sparkOf } from '../screens/story/Faces';
import { useSpecs } from '../screens/story/ultraLook';
import './story.css';

function useStory(): StoryNow | null {
  const pid = useProfileId();
  return useSave((s, env) => (pid ? campaignNow(s, env, pid) : null), [pid]);
}

/** `quiet`: the next-step card already says what to do, so only the button. */
export function StoryButton({ quiet }: { quiet: boolean }) {
  const app = useApp();
  const now = useStory();
  if (!now) return null;
  const home = now.lamp.filter(Boolean).length;
  const calls = now.state === 'ready' || (now.state === 'going' && now.scene);
  const open = (): void => { uiSound('tap'); app.ui.open('story', {}); };
  return (
    <div class="h-story">
      <button type="button" class={cx('h-story__btn', calls && 'is-calling')} data-state={now.state} onClick={open} title="El cuaderno del Faro"
        aria-label={`El cuaderno del Faro. ${now.hidden ? 'Los ocho en casa' : `${home} de 7 colores en casa`}${now.state === 'ready' ? '. Hay un capítulo nuevo' : now.scene ? '. La historia sigue' : ''}`}>
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="30" class="h-story__disc" />
          {SPARKS.map((s, i) => {
            const a = Math.PI * (-0.5 + (now.hidden ? (i - 3.5) * 0.25 : (i - 3) * 0.285));
            return <circle key={s.id} cx={32 + Math.cos(a) * 24} cy={32 + Math.sin(a) * 24} r="4.3" class="h-story__dot" style={now.lamp[i] ? { fill: s.colors[0] } : undefined} />;
          })}
          {now.hidden && <circle cx={32 + Math.cos(Math.PI * 0.375) * 24} cy={32 + Math.sin(Math.PI * 0.375) * 24} r="4.3" class="h-story__dot is-eighth" />}
        </svg>
        <Icon name="lighthouse" size={31} class="h-story__faro" />
        {calls && <span class="h-story__spark"><Icon name="sparkle" size={24} /></span>}
      </button>
      {now.state === 'going' && !quiet && (
        <button type="button" class="h-story__ribbon k-hud" key={`${now.chapter}:${now.step}`} onClick={open}>
          <span>{now.scene ? '¡La historia sigue!' : now.todo}</span>
          {!now.scene && now.need > 1 && <b>{now.have}/{now.need}</b>}
        </button>
      )}
    </div>
  );
}

/** What is said on the island while the story goes on. */
export function StoryLine() {
  const line = useUi(s => s.story?.line ?? null), specs = useSpecs(useProfileId());
  if (!line) return null;
  return (
    <div class="h-line k-hud" key={line.key} role="status">
      <Face who={line.who} size={54} look={specs ? 'whole' : 'lines'} />
      <p><b>{line.who === 'lumi' ? 'Lumi' : sparkOf(line.who)?.name ?? 'Bruma'}</b>{line.text}</p>
    </div>
  );
}

const R = 40, LEN = 2 * Math.PI * R;
export function StillRing() {
  const k = useUi(s => s.story?.still ?? null);
  if (k === null) return null;
  return (
    <div class="h-still" role="status" aria-label="Quédate sin moverte">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={R} class="h-still__bed" />
        <circle cx="50" cy="50" r={R} class="h-still__fill" stroke-dasharray={`${LEN}`} stroke-dashoffset={LEN * (1 - k)} transform="rotate(-90 50 50)" />
      </svg>
      <Icon name="leaf" size={44} />
      <span class="k-hud">Shhh… sin moverte</span>
    </div>
  );
}

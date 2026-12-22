/**
 * The faces of "El secreto del Faro", drawn like Lumi (../../hud/Lumi.tsx): the seven colours, each a
 * chubby light with something of its own, and Bruma, a soft little cloud. Pure SVG, in their own colours.
 *
 *   <Face who="rojo" feel="cheer" size={84} />
 */
import type { ComponentChildren } from 'preact';
import type { Feel, HiddenDef, LightId, SparkDef } from '../../../data/campaign/types';
import { CATALOGS } from '../../../data';
import { cx } from '../../kit';
import { Lumi, type LumiMood } from '../../hud/Lumi';
import { UltraFace, type UltraLook } from './Ultra';
import './faces.css';

export type { UltraLook } from './Ultra';

export type FaceId = LightId | 'lumi';

export const SPARKS: SparkDef[] = CATALOGS.campaign?.sparks ?? [];
export const HIDDEN: HiddenDef | undefined = CATALOGS.campaign?.hidden;
export const sparkOf = (id: string): SparkDef | HiddenDef | undefined => (id === HIDDEN?.id ? HIDDEN : SPARKS.find(s => s.id === id));
/** Who comes home in a chapter without being a colour of the lamp. */
export const guestOf = (chapter: string): HiddenDef | undefined => (HIDDEN && CATALOGS.campaign?.chapters.find(c => c.id === chapter)?.guest === HIDDEN.id ? HIDDEN : undefined);
export const isFace = (who: string): who is FaceId => who === 'lumi' || who === 'bruma' || !!sparkOf(who);

const DROP = 'M50 24 C69 24 84 38 84 57 C84 76 69 88 50 88 C31 88 16 76 16 57 C16 38 31 24 50 24 Z';
const CLOUD = 'M27 84 C14 84 8 74 12 64 C6 54 14 43 25 44 C27 30 42 23 53 29 C64 22 79 30 79 43 C91 44 96 56 90 65 C94 76 86 84 74 84 Z';
const star = (x: number, y: number, r: number): string => `M${x} ${y - r} L${x + r * 0.32} ${y - r * 0.32} ${x + r} ${y} ${x + r * 0.32} ${y + r * 0.32} ${x} ${y + r} ${x - r * 0.32} ${y + r * 0.32} ${x - r} ${y} ${x - r * 0.32} ${y - r * 0.32}Z`;

/** What each colour has of its own: `back` behind the face, `front` on it. */
const OWN: Record<FaceId, { back?: ComponentChildren; front?: ComponentChildren }> = {
  // the leaf that nearly made him an apple, curled
  rojo: { back: (
    <>
      <path d="M50 27 C49 19 51 14 55 10" class="f-stem" />
      <path d="M53 21 C58 9 72 6 82 12 C80 22 66 27 53 21 Z" fill="#7BCB6B" stroke="#3F9A58" stroke-width="2.4" stroke-linejoin="round" />
      <path d="M56 19 C63 16 69 14 74 14" fill="none" stroke="#3F9A58" stroke-width="2" stroke-linecap="round" />
    </>
  ) },
  // a nightcap that slides over one side
  naranja: { front: (
    <g transform="rotate(7 50 34)">
      <path d="M20 40 C22 17 44 5 64 11 C78 15 88 25 91 39 C82 32 77 31 73 33 C74 36 78 38 79 41 C60 33 38 33 20 40 Z" fill="#8E7BD0" stroke="#6A57AE" stroke-width="2.4" stroke-linejoin="round" />
      <path d="M36 17 C39 23 40 29 40 34 M52 11 C56 18 58 25 58 33" fill="none" stroke="#C9BDF2" stroke-width="5" />
      <path d="M17 41 C36 31 62 31 82 41" fill="none" stroke="#6A57AE" stroke-width="13" stroke-linecap="round" />
      <path d="M17 40.5 C36 30.5 62 30.5 82 40.5" fill="none" stroke="#FFF6E4" stroke-width="9.5" stroke-linecap="round" />
      <circle cx="92" cy="43" r="7" fill="#FFF6E4" stroke="#6A57AE" stroke-width="2.2" />
    </g>
  ) },
  // always dressed for the show
  amarillo: { back: <path d="M31 24 L36 9 44 18 50 6 56 18 64 9 69 24 Z" fill="#FFF3B8" stroke="#E0A321" stroke-width="2.4" stroke-linejoin="round" />, front: (
    <g stroke="#B3326B" stroke-width="2.2" stroke-linejoin="round" fill="#E86A9E">
      <path d="M48 87 C38 78 30 79 28 82 C26 87 27 93 30 95 C35 97 42 93 48 89 Z" />
      <path d="M52 87 C62 78 70 79 72 82 C74 87 73 93 70 95 C65 97 58 93 52 89 Z" />
      <circle cx="50" cy="88" r="4.8" fill="#FF9CC0" />
    </g>
  ) },
  // a sprout that has all the time in the world
  verde: { back: (
    <>
      <path d="M50 30 C50 22 50 18 50 13" class="f-stem" />
      <path d="M50 16 C42 16 33 12 31 3 C41 0 50 6 50 16 Z" fill="#D3F2BE" stroke="#3F9A58" stroke-width="2.4" stroke-linejoin="round" />
      <path d="M50 18 C52 9 61 4 70 7 C70 16 60 21 50 18 Z" fill="#A5E28C" stroke="#3F9A58" stroke-width="2.4" stroke-linejoin="round" />
    </>
  ) },
  // a wave about to break over her head
  azul: { front: (
    <>
      <path d="M17 50 C18 24 38 8 60 11 C74 13 82 24 78 33 C75 40 65 40 63 33 C62 29 65 26 69 27 C64 21 53 24 50 33 C40 32 26 37 17 50 Z" fill="#2A6FC0" />
      <path d="M22 41 C27 25 42 15 58 16 C68 17 74 23 74 29" fill="none" stroke="#C4E8FF" stroke-width="4.6" stroke-linecap="round" />
      <circle cx="87" cy="20" r="3.6" fill="#C4E8FF" /><circle cx="82" cy="10" r="2.4" fill="#C4E8FF" />
    </>
  ) },
  // freckles that are stars
  anil: { front: (
    <g fill="#FFF3B8">
      <path d={star(29, 38, 5)} /><path d={star(45, 32, 3.4)} /><path d={star(73, 42, 3.8)} />
      <path d={star(27, 71, 2.8)} /><path d={star(35, 76, 3.2)} /><path d={star(66, 75, 3.6)} /><path d={star(74, 69, 2.5)} />
    </g>
  ) },
  // one curl, and all the drama in it
  violeta: { front: (
    <>
      <path d="M81 45 C78 20 48 6 27 18 C13 26 12 44 24 48 C34 51 40 42 34 37 C31 34 27 37 28 40 C22 34 30 25 42 27 C58 29 66 40 81 45 Z" fill="#6F3FB0" />
      <path d="M72 35 C61 20 41 15 29 23 C21 28 19 36 22 41" fill="none" stroke="#E6CFFF" stroke-width="3.2" stroke-linecap="round" />
    </>
  ) },
  ultra: {},
  bruma: {},
  lumi: {},
};

const Eye = ({ x, y = 55, r = 1 }: { x: number; y?: number; r?: number }) => (
  <>
    <ellipse cx={x} cy={y} rx={3.4 * r} ry={4.4 * r} class="lumi__ink" />
    <circle cx={x + 1.2 * r} cy={y - 1.6 * r} r={1.25 * r} class="lumi__spark" />
  </>
);
const Line = ({ d }: { d: string }) => <path d={d} class="lumi__line" />;

/** Eyes and mouth for each feeling (the eyes at 41 and 59, 55: the same as Lumi's). */
const FEEL: Record<Feel, ComponentChildren> = {
  happy: <><g class="lumi__eyes"><Eye x={41} /><Eye x={59} /></g><Line d="M45 64.5 Q50 69.5 55 64.5" /></>,
  cheer: <>
    <Line d="M36.5 56.5 Q41 50 45.5 56.5" /><Line d="M54.5 56.5 Q59 50 63.5 56.5" />
    <path d="M43.5 62.5 Q50 63.5 56.5 62.5 Q56 72 50 72 Q44 72 43.5 62.5 Z" class="lumi__mouth" /><ellipse cx="50" cy="69" rx="3" ry="1.8" class="lumi__tongue" />
  </>,
  wow: <><Eye x={40.5} y={54} r={1.35} /><Eye x={59.5} y={54} r={1.35} /><Line d="M36 45.5 Q40 42.5 44 44.5" /><Line d="M56 44.5 Q60 42.5 64 45.5" /><ellipse cx="50" cy="68" rx="3.6" ry="4.6" class="lumi__mouth" /></>,
  think: <><Eye x={43} y={53.5} /><Eye x={61} y={53.5} /><Line d="M37.5 46.5 Q42 45.5 46 47.5" /><Line d="M56 45.5 Q61 41 66 43.5" /><Line d="M46.5 67 Q51 64 56 65.5" /></>,
  sad: <><Eye x={41} y={56.5} /><Eye x={59} y={56.5} /><Line d="M36 49.5 Q40 46 44.5 46" /><Line d="M55.5 46 Q60 46 64 49.5" /><Line d="M45.5 68.5 Q50 64 54.5 68.5" /><path d="M66 60 C69 64 69.5 66 67.5 67.5 C65.5 68.5 63.5 66.5 66 60 Z" class="f-tear" /></>,
  shy: <><Eye x={39} y={57.5} /><Eye x={57} y={57.5} /><ellipse cx="33.5" cy="64.5" rx="6.6" ry="4" class="lumi__cheek" /><ellipse cx="66.5" cy="64.5" rx="6.6" ry="4" class="lumi__cheek" /><Line d="M45 67 Q47.5 64.8 50 67 Q52.5 69.2 55 67" /></>,
  sleepy: <><Line d="M36.5 55 Q41 59.5 45.5 55" /><Line d="M54.5 55 Q59 59.5 63.5 55" /><ellipse cx="50" cy="66.5" rx="2.6" ry="2.2" class="lumi__mouth" /></>,
  proud: <><Line d="M36.5 53 Q41 57.5 45.5 53" /><Line d="M54.5 53 Q59 57.5 63.5 53" /><Line d="M36 45.5 Q40.5 41.5 45 44.5" /><Line d="M55 44.5 Q59.5 41.5 64 45.5" /><Line d="M42.5 63 Q50 72 57.5 63" /></>,
};

const LUMI_MOOD: Partial<Record<Feel, LumiMood>> = { happy: 'happy', cheer: 'cheer', sleepy: 'sleepy' };

export function Face({ who, feel = 'happy', size = 84, off, look = 'whole', class: cls }: { who: FaceId; feel?: Feel; size?: number; /** Not home yet: asleep, without colour. */ off?: boolean; /** How much of Ultravioleta can be seen (`useUltraLook`). */ look?: UltraLook; class?: string }) {
  if (who === 'lumi') return <Lumi mood={LUMI_MOOD[feel] ?? 'happy'} face={LUMI_MOOD[feel] ? undefined : FEEL[feel]} size={size} class={cls} />;
  if (who === 'ultra') return <UltraFace look={look} feel={feel} size={size} class={cls}>{FEEL[feel]}</UltraFace>;
  const own = OWN[who], [main, light, deep] = who === 'bruma' ? ['#EAF0FB', '#FFFFFF', '#AFC0DE'] : sparkOf(who)?.colors ?? ['#EADFF5', '#FFFFFF', '#C7B8DC'];
  const shape = who === 'bruma' ? CLOUD : DROP;
  return (
    <span class={cx('f-face', `f-face--${who}`, off && 'is-off', cls)} data-feel={feel} style={{ width: `${size}px`, height: `${size}px`, '--f-main': main, '--f-light': light, '--f-deep': deep }} aria-hidden="true">
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <g class="f-face__body">
          {own.back}
          <path d={shape} class="f-lip" transform="translate(0 4)" />
          <path d={shape} class="f-main" />
          <ellipse cx="50" cy="72" rx="22" ry="11" class="f-glow" />
          {own.front}
          {who !== 'naranja' && who !== 'azul' && who !== 'violeta' && <ellipse cx="32" cy="41" rx="6.5" ry="4" transform="rotate(-35 32 41)" class="lumi__shine" />}
          {feel !== 'shy' && <><ellipse cx="32.5" cy="64" rx="5.2" ry="3.4" class="lumi__cheek" /><ellipse cx="67.5" cy="64" rx="5.2" ry="3.4" class="lumi__cheek" /></>}
          {off ? FEEL.sleepy : FEEL[feel]}
          {who === 'violeta' && feel !== 'cheer' && <Line d="M63.5 51.5 L67 49 M64.5 54.5 L68.5 53.5" />}
        </g>
      </svg>
    </span>
  );
}

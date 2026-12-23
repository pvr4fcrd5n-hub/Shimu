/**
 * The 3D pictures of a lesson: one thing (`thing`), a whole scene of the pack (`picture`, a tap shows it big) and a
 * week with the days something is done (`week`). The engine draws them (src/engine/lesson/); here they are paper.
 */
import { createContext } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import type { AvatarSpec, EquippedOutfit, PictureSpec, Visual } from '../../../../core/types';
import { LESSON_PEOPLE, LESSON_THINGS } from '../../../../data/lessonThings';
import type { ThumbRequest } from '../../../../engine/api';
import { useThumb } from '../../../app/context';
import { Icon, Sheet, cx } from '../../../kit';

/** The scenes of the pack on screen, and the player's own character for the ones that have it. */
export interface LessonPictures { find(id: string): PictureSpec | undefined; you?: { avatar: AvatarSpec; outfit?: EquippedOutfit } }
export const LessonPicturesCtx = createContext<LessonPictures | null>(null);

/** What the engine is asked for (also ahead of time, so the next step's scene is ready). */
export function sceneRequest(pictures: LessonPictures | null, id: string): ThumbRequest | null {
  const spec = pictures?.find(id);
  if (!spec) return null;
  return { kind: 'picture', spec, ...(pictures!.you && spec.cast?.some(a => a.who === 'you') ? { you: pictures!.you } : {}) };
}

/** The English name of a thing, an animal or somebody of the lessons. */
export const thingName = (is: string): string => LESSON_THINGS[is]?.en ?? LESSON_PEOPLE[is]?.name ?? is;

export function ThingVisual({ is, px }: { is: string; px: number }) {
  const url = useThumb({ kind: 'thing', is, size: px <= 76 ? 76 : px <= 124 ? 124 : 212 });
  return (
    <span class={cx('s-lthing', url === '' && 'is-lost')} style={{ width: `${px}px`, height: `${px}px` }} role="img" aria-label={thingName(is)}>
      {url ? <img src={url} alt="" draggable={false} /> : url === '' ? <Icon name="camera" size={Math.round(px * 0.5)} /> : <span class="s-lthing__wait" />}
    </span>
  );
}

export function SceneVisual({ id, still }: { id: string; still?: boolean }) {
  const pictures = useContext(LessonPicturesCtx);
  const spec = pictures?.find(id);
  const url = useThumb(sceneRequest(pictures, id));
  const [big, setBig] = useState(false);
  if (!spec) return null;
  const photo = url ? <img src={url} alt={spec.alt} draggable={false} /> : <span class="s-lscene__wait" role="img" aria-label={spec.alt}><Icon name="camera" size={44} /></span>;
  if (still) return <span class={cx('s-lscene', url && 'is-ready')}>{photo}</span>;
  return (
    <>
      <button type="button" class={cx('s-lscene', url && 'is-ready')} onClick={() => { if (url) setBig(true); }} aria-label={`Ver el dibujo más grande. ${spec.alt}`}>
        {photo}
        {url && <span class="s-lscene__zoom" aria-hidden="true"><Icon name="search" size={22} /></span>}
      </button>
      <Sheet open={big} onClose={() => setBig(false)} title="Mira con calma" icon="search" iconTone="sky" size="lg" class="s-lscene-sheet">
        {url && <BigScene url={url} alt={spec.alt} />}
      </Sheet>
    </>
  );
}

/** As tall as the page allows; wider than the page, it moves with the finger. */
function BigScene({ url, alt }: { url: string; alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  const centre = (): void => {
    const b = box.current;
    if (!b) return;
    b.scrollLeft = (b.scrollWidth - b.clientWidth) / 2;
    setWide(b.scrollWidth > b.clientWidth + 8);
  };
  useEffect(() => { const t = setTimeout(centre, 60); return () => clearTimeout(t); }, [url]);
  return (
    <div class="s-lbig">
      <div class="s-lbig__view" ref={box}><img src={url} alt={alt} draggable={false} onLoad={centre} /></div>
      {wide && <p class="s-lbig__tip"><Icon name="hand" size={22} /> Muévela con tu dedo.</p>}
    </div>
  );
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** A week, Sunday first: the thing on each day it is done, a dash on the others. Small, only the days are marked. */
export function WeekVisual({ on, is, px }: { on: number[]; is: string; px: number }) {
  const small = px < 130;
  const url = useThumb(small ? null : { kind: 'thing', is, size: 76 });
  return (
    <span class={cx('s-lweek', small && 's-lweek--small')} role="img" aria-label={on.length ? `${thingName(is)}: ${on.map(d => DAYS[d]).join(', ')}` : `${thingName(is)}: no day`}>
      {DAYS.map((d, i) => (
        <span key={d} class={cx('s-lweek__day', on.includes(i) && 'is-on')}>
          <span class="s-lweek__name">{small ? d[0] : d}</span>
          <span class="s-lweek__mark">{on.includes(i) ? (small ? <Icon name="check" size={13} /> : url ? <img src={url} alt="" draggable={false} /> : null) : <i />}</span>
        </span>
      ))}
    </span>
  );
}

/** Every scene that a list of visuals needs, once each and in order. */
export function scenesOf(list: readonly (Visual | undefined)[]): string[] {
  return [...new Set(list.flatMap(v => (v?.kind === 'picture' ? [v.id] : [])))];
}

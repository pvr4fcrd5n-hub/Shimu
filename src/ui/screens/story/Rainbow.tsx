/** The rainbow of the Faro: an arc of seven bands that fills up as the colours come home, a face for each one. */
import { cx } from '../../kit';
import type { HiddenDef, SparkDef } from '../../../data/campaign/types';
import { Face, HIDDEN, SPARKS, type UltraLook } from './Faces';
import './rainbow.css';

/** The arcs on a 360 × 196 drawing: the outer radius of the bands, how wide each is, and where the faces go. */
/** Whose face is number `i` of the rainbow: the seven, and after them the one who lives beside violet. */
export const colorAt = (i: number): SparkDef | HiddenDef => SPARKS[i] ?? HIDDEN!;

const CX = 180, CY = 180, R = 122, W = 9.4, FACES = 152;

/** Her band goes inside violet, and her face where it ends. */
const R8 = R - 7 * W - 6.2;

const arc = (r: number): string => `M${CX - r} ${CY} A${r} ${r} 0 0 1 ${CX + r} ${CY}`;

export function Rainbow({ lamp, hidden, look = 'lines', fresh, picked, onPick, faces = true, class: cls }: {
  lamp: readonly boolean[];
  /** The eighth is home too (nothing tells of her before). */
  hidden?: boolean;
  look?: UltraLook;
  /** The band that has just been won: it draws itself. */
  fresh?: number;
  picked?: number | null;
  /** A face was tapped (without it they are only a picture). */
  onPick?: (i: number) => void;
  faces?: boolean;
  class?: string;
}) {
  const home = lamp.filter(Boolean).length;
  return (
    <div class={cx('r-bow', faces && 'has-faces', cls)} role={onPick ? 'group' : 'img'} aria-label={hidden ? 'Los siete colores y Ultravioleta, en casa' : `${home} de 7 colores en casa`}>
      <svg viewBox={faces ? '0 0 360 196' : '50 50 260 140'} aria-hidden="true">
        {SPARKS.map((s, i) => {
          const r = R - W / 2 - i * W, len = Math.PI * r;
          return (
            <g key={s.id}>
              <path d={arc(r)} class="r-bow__bed" stroke-width={W - 1.6} />
              {lamp[i] && <path d={arc(r)} class={cx('r-bow__band', fresh === i && 'is-fresh')} stroke={s.colors[0]} stroke-width={W + 0.4} style={{ '--len': len }} stroke-dasharray={`${len}`} />}
            </g>
          );
        })}
        {hidden && <path d={arc(R8)} class={cx('r-bow__eighth', fresh === SPARKS.length && 'is-fresh')} />}
        {/* the Faro under it, its light on once somebody is home */}
        <g class={cx('r-bow__faro', home > 0 && 'is-lit')}>
          <circle cx={CX} cy={CY - 37} r="17" class="r-bow__halo" />
          <path d="M168 182 L171.5 146 H188.5 L192 182 Z" class="r-bow__tower" />
          <path d="M170.6 156 h18.8 l1 10 h-20.8 Z" class="r-bow__stripe" />
          <rect x="173" y="136" width="14" height="10" rx="2.5" class="r-bow__glass" />
          <path d="M170 137 L180 127 190 137 Z" class="r-bow__roof" />
          <path d="M160 183 H200" class="r-bow__ground" />
        </g>
      </svg>
      {faces && SPARKS.map((s, i) => {
        const a = Math.PI * (1 - (i + 0.5) / 7) , x = CX + Math.cos(a) * FACES, y = CY - Math.sin(a) * FACES;
        const style = { left: `${(x / 360) * 100}%`, top: `${(y / 196) * 100}%` };
        const face = <Face who={s.id} feel={lamp[i] ? 'happy' : 'sleepy'} off={!lamp[i]} size={46} />;
        return onPick
          ? <button key={s.id} type="button" class={cx('r-bow__face', picked === i && 'is-on')} style={style} onClick={() => onPick(i)} aria-label={`${s.name}${lamp[i] ? ', ya está en casa' : ''}. Escuchar en inglés`}>{face}</button>
          : <span key={s.id} class="r-bow__face" style={style}>{face}</span>;
      })}
      {faces && hidden && HIDDEN && (() => {
        const i = SPARKS.length, style = { left: `${((CX + R8 - 11) / 360) * 100}%`, top: `${((CY - 14) / 196) * 100}%` }, face = <Face who={HIDDEN.id} look={look} size={42} />;
        return onPick
          ? <button type="button" class={cx('r-bow__face', picked === i && 'is-on')} data-hidden style={style} onClick={() => onPick(i)} aria-label={`${HIDDEN.name}, ya está en casa. Escuchar en inglés`}>{face}</button>
          : <span class="r-bow__face" style={style}>{face}</span>;
      })()}
    </div>
  );
}

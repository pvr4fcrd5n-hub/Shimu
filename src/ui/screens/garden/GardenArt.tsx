/**
 * The garden bed, drawn in code: a wooden frame with soil (darker and shiny when watered today),
 * and a little plant that grows with each watered day, then fills with fruit or flowers.
 * `splash` bumps when the kid waters: a can tilts and drops fall.
 */
import { cx } from '../../kit';
import './GardenArt.css';

/** Produce colours (illustration only): [main, accent]. */
const PRODUCE: Record<string, { c: string; c2: string; flower: boolean }> = {
  f_strawberry: { c: '#F2606F', c2: '#7CC77E', flower: false },
  f_carrot: { c: '#FF9A3C', c2: '#7CC77E', flower: false },
  f_pumpkin: { c: '#FFA94D', c2: '#8FCB72', flower: false },
  f_daisy: { c: '#FFFDF4', c2: '#FFD95A', flower: true },
  f_tulip: { c: '#FF8FB1', c2: '#FFD1DF', flower: true },
  f_sunflower: { c: '#FFD447', c2: '#9B6B43', flower: true },
  f_dahlia: { c: '#C77DDB', c2: '#F3C8FF', flower: true },
};
const FALLBACK = { c: '#FF8FB1', c2: '#FFD95A', flower: true };

export interface GardenArtProps {
  stage: number;
  days: number;
  planted: boolean;
  ripe: boolean;
  wet: boolean;
  produce?: string;
  splash: number;
}

const SPOTS = [[-26, -40], [24, -46], [-4, -62], [-30, -14], [30, -20]] as const;

export function GardenArt({ stage, days, planted, ripe, wet, produce, splash }: GardenArtProps) {
  const p = (produce && PRODUCE[produce]) || FALLBACK;
  const g = ripe ? 1 : Math.max(0, Math.min(1, stage / Math.max(1, days)));
  const stem = 16 + 48 * g;
  const leafS = 0.6 + 0.6 * g;
  return (
    <svg class={cx('s-gart', wet && 'is-wet', ripe && 'is-ripe')} viewBox="0 0 320 190" role="img"
      aria-label={!planted ? 'Tierra lista para plantar' : ripe ? 'Planta lista para cosechar' : 'Una plantita creciendo'}>
      {/* soft ground shadow */}
      <ellipse cx="160" cy="172" rx="140" ry="14" fill="#E9DCF2" />
      {/* wooden frame */}
      <rect x="28" y="112" width="264" height="56" rx="18" fill="#B98558" />
      <rect x="28" y="106" width="264" height="54" rx="18" fill="#D9A877" />
      <path d="M60 112v42M110 112v42M160 112v42M210 112v42M260 112v42" stroke="#C99466" stroke-width="3" stroke-linecap="round" />
      {/* soil */}
      <ellipse class="s-gart__soil" cx="160" cy="112" rx="122" ry="22" />
      <path class="s-gart__rows" d="M66 110q24-8 48 0M128 106q32-9 64 0M206 110q24-8 48 0" fill="none" stroke-width="4" stroke-linecap="round" />
      {wet && (
        <g class="s-gart__shine" fill="#FFFFFF" opacity="0.5">
          <ellipse cx="96" cy="114" rx="8" ry="2.5" />
          <ellipse cx="214" cy="117" rx="10" ry="3" />
          <ellipse cx="150" cy="122" rx="6" ry="2" />
        </g>
      )}

      {!planted && (
        <g class="s-gart__ready">
          <path d="M160 70l5 11 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2z" fill="#FFE27A" stroke="#E7B43C" stroke-width="2.5" stroke-linejoin="round" />
          <circle cx="118" cy="86" r="4" fill="#FFE27A" />
          <circle cx="204" cy="80" r="3" fill="#FFE27A" />
        </g>
      )}

      {planted && (
        <g class="s-gart__plant" transform="translate(160 110)">
          {/* mound */}
          <ellipse cx="0" cy="0" rx="22" ry="7" fill="#7A4B31" />
          {stage === 0 && !ripe ? (
            <g>
              <circle cx="-7" cy="-3" r="3" fill="#E8C48C" />
              <circle cx="3" cy="-5" r="3" fill="#E8C48C" />
              <circle cx="9" cy="-1" r="2.6" fill="#E8C48C" />
              <path d="M0 -4v-10" stroke="#6CBF6A" stroke-width="4" stroke-linecap="round" />
              <path d="M0 -12c-6-6-12-4-12 0 4 3 9 3 12 0z" fill="#8DD48A" />
            </g>
          ) : (
            <g class="s-gart__sway">
              <path d={`M0 -2C${-4} ${-stem * 0.4} 4 ${-stem * 0.7} 0 ${-stem}`} stroke="#5DB45E" stroke-width={4 + 3 * g} fill="none" stroke-linecap="round" />
              <g transform={`translate(0 ${-stem * 0.45}) scale(${leafS})`}>
                <path d="M0 0c-10-14-30-12-32-2 10 8 24 8 32 2z" fill="#8DD48A" stroke="#5DB45E" stroke-width="2" />
                <path d="M0 0c10-14 30-12 32-2-10 8-24 8-32 2z" fill="#8DD48A" stroke="#5DB45E" stroke-width="2" />
              </g>
              {g >= 0.6 && (
                <g transform={`translate(0 ${-stem * 0.78}) scale(${leafS * 0.8})`}>
                  <path d="M0 0c-8-12-24-10-26-2 8 7 19 7 26 2z" fill="#A6E0A0" stroke="#5DB45E" stroke-width="2" />
                  <path d="M0 0c8-12 24-10 26-2-8 7-19 7-26 2z" fill="#A6E0A0" stroke="#5DB45E" stroke-width="2" />
                </g>
              )}
              {!ripe && <circle cx="0" cy={-stem - 4} r={4 + 3 * g} fill={p.c2} stroke="#5DB45E" stroke-width="2" />}
              {ripe && (
                <g transform={`translate(0 ${-stem + 30})`}>
                  {SPOTS.map(([x, y], i) => (
                    <g key={i} class="s-gart__fruit" style={{ animationDelay: `${i * 90}ms` }} transform={`translate(${x} ${y})`}>
                      {p.flower ? (
                        <g>
                          {[0, 72, 144, 216, 288].map(a => (
                            <ellipse key={a} cx="0" cy="-8" rx="6" ry="8" fill={p.c} stroke="#00000018" stroke-width="1.5" transform={`rotate(${a})`} />
                          ))}
                          <circle r="5.5" fill={p.c2} />
                        </g>
                      ) : (
                        <g>
                          <circle r="10" fill={p.c} stroke="#00000020" stroke-width="2" />
                          <ellipse cx="-3" cy="-4" rx="3" ry="2" fill="#FFFFFF" opacity="0.55" />
                          <path d="M-4 -9l4 3 4-3" stroke={p.c2} stroke-width="3" fill="none" stroke-linecap="round" />
                        </g>
                      )}
                    </g>
                  ))}
                </g>
              )}
            </g>
          )}
        </g>
      )}

      {splash > 0 && (
        <g class="s-gart__water" key={splash}>
          <g class="s-gart__can">
            <path d="M214 34h34v26a6 6 0 0 1-6 6h-22a6 6 0 0 1-6-6z" fill="#7FC8F8" stroke="#4A9BD1" stroke-width="3" />
            <path d="M214 44l-24-14" stroke="#4A9BD1" stroke-width="6" stroke-linecap="round" />
            <path d="M218 34c0-10 26-10 26 0" fill="none" stroke="#4A9BD1" stroke-width="4" />
          </g>
          {[0, 1, 2, 3, 4, 5].map(i => (
            <path key={i} class="s-gart__drop" style={{ animationDelay: `${180 + i * 110}ms` }}
              d={`M${176 + (i % 3) * 9 - 6} 42c0 0 -6 8 -6 12a6 6 0 0 0 12 0c0-4-6-12-6-12z`} fill="#7FC8F8" />
          ))}
        </g>
      )}
    </svg>
  );
}

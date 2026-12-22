/** Little island postcards drawn in code (one landmark per island, tinted with the island accent). */
import type { JSX } from 'preact';

const INK = '#4a3b5c';
const S = { stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const;

function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 C2 -14 4 -26 2 -38" fill="none" {...S} stroke-width={5} stroke="#9a6b4f" />
      <path d="M0 0 C2 -14 4 -26 2 -38" fill="none" stroke={INK} stroke-width={1.5} opacity={0.4} />
      <path d="M2 -38 C-10 -44 -20 -40 -24 -32 C-14 -36 -6 -36 2 -38 Z" fill="#7fd494" {...S} />
      <path d="M2 -38 C14 -46 24 -42 28 -34 C18 -38 10 -38 2 -38 Z" fill="#7fd494" {...S} />
      <path d="M2 -38 C-2 -50 6 -56 14 -54 C8 -50 4 -45 2 -38 Z" fill="#4fae7b" {...S} />
      <circle cx="0" cy="-35" r="3" fill="#9a6b4f" {...S} stroke-width={1.5} />
    </g>
  );
}

function Landmark({ id, accent }: { id: string; accent: string }): JSX.Element {
  switch (id) {
    case 'shimu':
      return (
        <g>
          <Palm x={66} y={92} />
          {/* little house */}
          <path d="M112 92 V72 H140 V92 Z" fill="#fff6e4" {...S} />
          <path d="M106 74 L126 58 L146 74 Z" fill={accent} {...S} />
          <rect x="122" y="80" width="8" height="12" rx="3" fill="#d9a77e" {...S} stroke-width={2} />
          {/* lighthouse */}
          <path d="M168 94 L171 52 H183 L186 94 Z" fill="#fff6e4" {...S} />
          <path d="M169.6 66 H184.4 L185 76 H169 Z" fill={accent} />
          <rect x="169" y="42" width="16" height="11" rx="4" fill="#ffe27a" {...S} />
          <path d="M168 43 Q177 32 186 43 Z" fill={accent} {...S} />
        </g>
      );
    case 'coral':
      return (
        <g>
          {/* giant conch */}
          <path d="M96 94 C86 70 104 48 128 52 C150 56 160 76 150 94 Z" fill="#ffc9a3" {...S} />
          <path d="M104 90 C100 74 112 62 126 64 M114 92 C112 80 120 72 130 74 M126 92 C126 86 130 82 136 84" fill="none" {...S} stroke-width={2} />
          <path d="M150 94 C160 90 172 88 178 80" fill="none" {...S} />
          {/* coral */}
          <path d="M62 94 V80 M62 84 C56 80 56 72 58 68 M62 82 C68 78 70 72 68 66" fill="none" stroke={accent} stroke-width={6} stroke-linecap="round" />
          <path d="M62 94 V80 M62 84 C56 80 56 72 58 68 M62 82 C68 78 70 72 68 66" fill="none" stroke={INK} stroke-width={1.5} stroke-linecap="round" opacity={0.5} />
          <circle cx="188" cy="90" r="5" fill="#ff9cc0" {...S} stroke-width={2} />
          <Palm x={200} y={94} s={0.7} />
        </g>
      );
    case 'bosque':
      return (
        <g>
          {/* trees */}
          <path d="M60 94 V76" {...S} stroke="#9a6b4f" stroke-width={5} />
          <circle cx="60" cy="66" r="16" fill={accent} {...S} />
          <circle cx="54" cy="62" r="5" fill="#7fd494" />
          <path d="M184 94 V80" {...S} stroke="#9a6b4f" stroke-width={4} />
          <circle cx="184" cy="72" r="12" fill="#7fd494" {...S} />
          {/* giant mushroom */}
          <path d="M116 94 C116 84 118 76 120 70 H132 C134 76 136 84 136 94 Z" fill="#fff6e4" {...S} />
          <path d="M94 72 C96 50 156 50 158 72 Z" fill="#ff9e8a" {...S} />
          <circle cx="112" cy="62" r="4" fill="#fff6e4" />
          <circle cx="132" cy="58" r="5" fill="#fff6e4" />
          <circle cx="146" cy="66" r="3.5" fill="#fff6e4" />
          {/* small mushroom */}
          <path d="M156 94 V86 M148 87 C149 78 163 78 164 87 Z" fill="#c9b4f4" {...S} />
        </g>
      );
    case 'cumbre':
      return (
        <g>
          <path d="M70 94 L118 36 L136 54 L150 42 L190 94 Z" fill={accent} {...S} />
          <path d="M108 48 L118 36 L128 46 L122 50 L116 44 Z" fill="#fdfbff" {...S} stroke-width={2} />
          <path d="M150 18 l3 7 7 3 -7 3 -3 7 -3-7 -7-3 7-3z" fill="#ffe27a" {...S} stroke-width={2} />
          <path d="M96 22 l2 4 4 2 -4 2 -2 4 -2-4 -4-2 4-2z" fill="#ffe27a" {...S} stroke-width={1.5} />
        </g>
      );
    case 'numeros': {
      // a half moon of peach sand open towards us, the lagoon inside it, the islet and its floating crystal
      const gem = (x: number, y: number, w: number, h: number, c: string, lit: string, lean = 0) => (
        <g transform={`rotate(${lean} ${x} ${y})`}>
          <path d={`M${x - w} ${y} L${x - w} ${y - h * 0.68} L${x} ${y - h} L${x + w} ${y - h * 0.68} L${x + w} ${y} Z`} fill={c} {...S} stroke-width={2} />
          <path d={`M${x - w * 0.62} ${y - 2} L${x - w * 0.62} ${y - h * 0.62} L${x - w * 0.1} ${y - h * 0.86} L${x - w * 0.1} ${y - 2} Z`} fill={lit} opacity={0.75} />
        </g>
      );
      return (
        <g>
          <path d="M26 98 C26 82 72 74 128 74 C184 74 230 82 230 98 C230 110 210 118 176 116 C164 115 160 109 170 104 C186 97 172 88 128 88 C84 88 70 97 86 104 C96 109 92 115 80 116 C46 118 26 110 26 98 Z" fill="#ffd9b8" {...S} />
          <path d="M44 93 C58 82 92 79 128 79 C164 79 198 82 212 93 C196 85 164 83.5 128 83.5 C92 83.5 60 85 44 93 Z" fill="#a9e3b8" />
          <ellipse cx="128" cy="103" rx="38" ry="11" fill="#8ff0e4" />
          <path d="M98 101 q7 -3 14 0 M146 109 q7 -3 14 0 M104 110 q5 -2 10 0" fill="none" stroke="#fdfbff" stroke-width="2.5" stroke-linecap="round" />
          {gem(62, 84, 7, 32, '#ff9ecb', '#ffe0ef', -7)}
          {gem(76, 81, 5, 20, '#ffc9a0', '#fff0dc', 6)}
          {gem(181, 81, 5, 22, '#8fd8ff', '#e3f6ff', -5)}
          {gem(196, 84, 7.5, 36, '#b99bf0', '#e9ddff', 7)}
          {gem(210, 88, 4.5, 17, '#8fe8c4', '#e2fff2', 13)}
          {gem(47, 90, 4.5, 16, '#b99bf0', '#e9ddff', -14)}
          <ellipse cx="128" cy="98" rx="20" ry="6" fill="#ffd9b8" {...S} stroke-width={2} />
          <ellipse cx="128" cy="96.5" rx="13" ry="3.2" fill="#c9b4f4" />
          <ellipse cx="128" cy="58" rx="27" ry="34" fill="#fdfbff" opacity="0.45" />
          <path d="M128 22 L143 47 L128 89 L113 47 Z" fill="#a9c9ff" {...S} />
          <path d="M128 22 L128 89 L113 47 Z" fill="#d6e6ff" />
          <path d="M128 22 L135 48 L128 89 L121 48 Z" fill="#f3f0ff" opacity="0.9" />
          <path d="M113 47 L121 48 L128 51 L135 48 L143 47" fill="none" stroke={INK} stroke-width="1.5" opacity="0.45" />
          <path d="M128 22 L143 47 L128 89 L113 47 Z" fill="none" {...S} />
          <path d="M96 40 l2 5 5 2 -5 2 -2 5 -2-5 -5-2 5-2z M160 30 l2 4 4 2 -4 2 -2 4 -2-4 -4-2 4-2z" fill="#fdfbff" {...S} stroke-width={1.5} />
        </g>
      );
    }
    default:
      return <Palm x={128} y={92} />;
  }
}

/** A postcard: sky, sea, the island with its landmark. */
export function IslandArt({ id, accent }: { id: string; accent: string }) {
  const clouds = id === 'cumbre'; // the summit floats on a sea of clouds, on snow
  return (
    <svg class="s-map__art" viewBox="0 0 256 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="256" height="120" fill="#d6effb" />
      <circle cx="222" cy="24" r="12" fill="#ffe27a" opacity="0.9" />
      <path d="M20 30 q8 -10 18 -4 q8 -8 16 0 q8 0 8 6 H18 q-4 -2 2 -2z" fill="#fdfbff" />
      <path d="M160 18 q6 -8 14 -3 q6 -6 12 0 q6 0 6 5 H158 q-2 -2 2 -2z" fill="#fdfbff" />
      <rect y="86" width="256" height="34" fill={clouds ? '#e4dcfa' : '#6fd3d8'} />
      <path d="M0 92 q16 -5 32 0 t32 0 t32 0 t32 0 t32 0 t32 0 t32 0 t32 0" fill="none" stroke="#fdfbff" stroke-width={clouds ? 5 : 2.5} opacity={clouds ? 0.95 : 0.7} />
      {clouds && <path d="M0 108 q16 -6 32 0 t32 0 t32 0 t32 0 t32 0 t32 0 t32 0 t32 0" fill="none" stroke="#fdfbff" stroke-width="5" opacity="0.8" />}
      <ellipse cx="128" cy="98" rx="98" ry="15" fill={clouds ? '#fdfbff' : '#f6d9a0'} {...S} />
      <ellipse cx="128" cy="95" rx="78" ry="9" fill={accent} opacity="0.35" />
      <Landmark id={id} accent={accent} />
    </svg>
  );
}

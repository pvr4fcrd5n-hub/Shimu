/** The Faro de Estrellas drawn in code: a striped tower whose lamp shines brighter with the family's stars. */
export function LighthouseArt({ glow, size = 120 }: { glow: number; size?: number }) {
  const g = Math.max(0, Math.min(1, glow));
  const beam = 0.15 + g * 0.75;
  return (
    <svg class="s-light__art" width={size * 0.86} height={size} viewBox="0 0 120 140" aria-hidden="true">
      <defs>
        <radialGradient id="s-light-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#fff6c2" stop-opacity={0.95} />
          <stop offset="0.55" stop-color="#ffe27a" stop-opacity={0.45 * beam + 0.1} />
          <stop offset="1" stop-color="#ffe27a" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="s-light-beam" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#fff3a8" stop-opacity={beam} />
          <stop offset="1" stop-color="#fff3a8" stop-opacity="0" />
        </linearGradient>
      </defs>
      {/* sea and island */}
      <ellipse cx="60" cy="130" rx="56" ry="9" fill="#a8ddf5" />
      <ellipse cx="60" cy="126" rx="40" ry="8" fill="#f6d9a0" stroke="#4a3b5c" stroke-width="2.5" />
      <path d="M30 124c6-8 14-6 18-2M74 122c5-6 12-6 17 0" fill="none" stroke="#4fae7b" stroke-width="5" stroke-linecap="round" />
      {/* beams */}
      <g class="s-light__beams">
        <path d="M66 34 L120 18 L120 52 Z" fill="url(#s-light-beam)" />
        <path d="M54 34 L0 18 L0 52 Z" fill="url(#s-light-beam)" transform="translate(0 0)" />
      </g>
      <circle class="s-light__halo" cx="60" cy="35" r={18 + g * 16} fill="url(#s-light-halo)" />
      {/* tower */}
      <path d="M44 122 L49 50 H71 L76 122 Z" fill="#fff6e4" stroke="#4a3b5c" stroke-width="2.5" stroke-linejoin="round" />
      <path d="M47.3 76 H72.7 L73.6 90 H46.4 Z M45.6 102 H74.4 L75.2 114 H44.8 Z M48.6 58 H71.4 L71.9 66 H48.1 Z" fill="#ff9cc0" />
      <path d="M44 122 L49 50 H71 L76 122 Z" fill="none" stroke="#4a3b5c" stroke-width="2.5" stroke-linejoin="round" />
      <rect x="55" y="100" width="10" height="22" rx="5" fill="#d9a77e" stroke="#4a3b5c" stroke-width="2.5" />
      {/* balcony and lamp room */}
      <rect x="44" y="46" width="32" height="7" rx="3.5" fill="#e86a9e" stroke="#4a3b5c" stroke-width="2.5" />
      <rect x="50" y="26" width="20" height="20" rx="6" fill={g > 0.02 ? '#ffe27a' : '#e4d9fb'} stroke="#4a3b5c" stroke-width="2.5" />
      <circle cx="60" cy="36" r="5" fill="#fffdf2" opacity={0.4 + g * 0.6} />
      <path d="M47 27 Q60 12 73 27 Z" fill="#e86a9e" stroke="#4a3b5c" stroke-width="2.5" stroke-linejoin="round" />
      <circle cx="60" cy="14" r="3" fill="#ffe27a" stroke="#4a3b5c" stroke-width="2" />
      {/* twinkles appear as the glow grows */}
      {g > 0.15 && <path class="s-light__tw" d="M18 70 l2 5 5 2 -5 2 -2 5 -2-5 -5-2 5-2z" fill="#ffe27a" stroke="#4a3b5c" stroke-width="1.5" />}
      {g > 0.4 && <path class="s-light__tw" style={{ animationDelay: '0.6s' }} d="M100 80 l2 5 5 2 -5 2 -2 5 -2-5 -5-2 5-2z" fill="#ffe27a" stroke="#4a3b5c" stroke-width="1.5" />}
      {g > 0.7 && <path class="s-light__tw" style={{ animationDelay: '1.2s' }} d="M96 8 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5-4 -4-1.5 4-1.5z" fill="#ffe27a" stroke="#4a3b5c" stroke-width="1.5" />}
    </svg>
  );
}

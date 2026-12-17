#!/usr/bin/env node
/**
 * Draws the app icon (Lumi the star over the island) and writes public/icons/*.
 *   node tools/make-icons.mjs
 * The art is generated here, in code: change the drawing below and run it again.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(out, { recursive: true });

function starPoints(R, r) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 === 0 ? R : r;
    pts.push(`${(Math.cos(a) * rad).toFixed(1)},${(Math.sin(a) * rad).toFixed(1)}`);
  }
  return pts.join(' ');
}

/** `round`: corner radius of the tile (0 = full bleed, for maskable icons). `k`: size of the art. */
function icon({ round = 112, k = 1 } = {}) {
  const star = starPoints(132, 80);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8FDDF5"/><stop offset="0.6" stop-color="#C6F1EC"/><stop offset="1" stop-color="#FFEFD0"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFF0A0"/><stop offset="1" stop-color="#FFC84A"/>
    </linearGradient>
    <clipPath id="tile"><rect width="512" height="512" rx="${round}"/></clipPath>
  </defs>
  <g clip-path="url(#tile)">
    <rect width="512" height="512" fill="url(#sky)"/>
    <circle cx="96" cy="112" r="34" fill="#FFFFFF" opacity="0.7"/><circle cx="134" cy="122" r="26" fill="#FFFFFF" opacity="0.7"/>
    <circle cx="420" cy="170" r="24" fill="#FFFFFF" opacity="0.65"/><circle cx="392" cy="178" r="18" fill="#FFFFFF" opacity="0.65"/>
    <ellipse cx="256" cy="520" rx="330" ry="150" fill="#6FD3E6"/>
    <ellipse cx="256" cy="506" rx="262" ry="112" fill="#A8ECE6"/>
    <ellipse cx="256" cy="500" rx="226" ry="96" fill="#F9E1AE"/>
    <ellipse cx="256" cy="492" rx="186" ry="78" fill="#A5E28C"/>
    <g transform="translate(256 ${256 - 6 * k}) scale(${k}) rotate(-7)">
      <ellipse cx="0" cy="182" rx="96" ry="20" fill="#3B2C7A" opacity="0.14"/>
      <path d="M-4 -150 C-16 -186 0 -214 26 -212 C48 -210 50 -184 32 -178" fill="none" stroke="#F5B53C" stroke-width="15" stroke-linecap="round"/>
      <polygon points="${star}" transform="translate(0 15)" fill="#EDA436" stroke="#EDA436" stroke-width="52" stroke-linejoin="round"/>
      <polygon points="${star}" fill="url(#gold)" stroke="url(#gold)" stroke-width="52" stroke-linejoin="round"/>
      <ellipse cx="-52" cy="-62" rx="30" ry="17" transform="rotate(-32 -52 -62)" fill="#FFFFFF" opacity="0.6"/>
      <ellipse cx="-36" cy="6" rx="12.5" ry="15.5" fill="#4A3470"/><circle cx="-32" cy="1" r="4.6" fill="#FFFFFF"/>
      <ellipse cx="36" cy="6" rx="12.5" ry="15.5" fill="#4A3470"/><circle cx="40" cy="1" r="4.6" fill="#FFFFFF"/>
      <ellipse cx="-66" cy="34" rx="20" ry="13" fill="#FF8FB0" opacity="0.85"/><ellipse cx="66" cy="34" rx="20" ry="13" fill="#FF8FB0" opacity="0.85"/>
      <path d="M-17 32 Q0 50 17 32" fill="none" stroke="#4A3470" stroke-width="8" stroke-linecap="round"/>
    </g>
  </g>
</svg>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
async function png(name, size, svg) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  writeFileSync(join(out, name), await page.screenshot({ omitBackground: true }));
  console.log('wrote', name);
}
writeFileSync(join(out, 'icon.svg'), icon());
await png('icon-192.png', 192, icon());
await png('icon-512.png', 512, icon());
await png('icon-maskable-512.png', 512, icon({ round: 0, k: 0.8 }));
await png('apple-touch-icon.png', 180, icon({ round: 0, k: 0.92 }));
await png('favicon-48.png', 48, icon({ round: 120 }));
await browser.close();

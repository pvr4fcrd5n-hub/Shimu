// Shared start of the island dev scripts (pasted in front of each by tools/island.mjs).
// URL parameters: island=<id> (default shimu), at=x,z (teleport), noui=1 (hide the HUD).
__shimu.dev.newGame({ profiles: 2 });
const __q = new URLSearchParams(location.search);
const __island = __q.get('island') || 'shimu';
await new Promise(r => setTimeout(r, 1500));
if (__island !== 'shimu') { __shimu.dev.fly(__island); await new Promise(r => setTimeout(r, 3500)); }
const __at = (__q.get('at') || '').split(',').map(Number);
if (__at.length === 2 && !Number.isNaN(__at[0])) __shimu.dev.teleport(__at[0], __at[1]);
if (__q.get('noui')) document.getElementById('app').style.display = 'none';
await new Promise(r => setTimeout(r, 1500));
// another agent's half-written file can raise the dev server's error overlay: it must not cover the picture
document.querySelectorAll('vite-error-overlay').forEach(e => e.remove());
const __w = __shimu.world, __isl = __w.debug.island(), __stage = __w.debug.stage();

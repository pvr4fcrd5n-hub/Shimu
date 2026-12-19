// Text map of the ground kinds (1 character per world unit) + what the player cannot reach.
// Colliders show as 'x' where they cover the cell centre. `unreachable` lists every spot (within its
// reach radius), find (within 0.8, the pick-up distance is 0.9) and NPC home (within 1.8) that no
// walkable cell connected to the spawn gets close to (festive props count in the fiesta season).
const t = __isl.terrain, half = __isl.def.half, nav = __isl.nav;
const ch = { sea: '~', wet: '-', sand: '.', bank: ':', grass: 'g', path: '#', pad: 'O', pond: 'w' };
const blockedAt = (x, z) => nav.colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r);
const rows = [];
for (let z = -half; z <= half; z += 1) {
  let s = '';
  for (let x = -half; x <= half; x += 1) s += blockedAt(x, z) ? 'x' : (ch[t.kindAt(x, z)] ?? '?');
  rows.push(String(z).padStart(4) + ' ' + s);
}
const head = '     ' + Array.from({ length: half * 2 + 1 }, (_, i) => Math.abs(i - half) % 10).join('');

// flood fill the nav grid from the spawn
const n = nav.n, cell = 0.5, seen = new Uint8Array(n * n);
const sp = __isl.def.spawn;
let start = -1, best = 1e9;
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
  if (!nav.grid[j * n + i]) continue;
  const d = Math.hypot(-half + i * cell - sp.x, -half + j * cell - sp.z);
  if (d < best) { best = d; start = j * n + i; }
}
const stack = [start]; seen[start] = 1;
while (stack.length) {
  const k = stack.pop(), i = k % n, j = (k / n) | 0;
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = i + di, b = j + dj;
    if (a < 0 || b < 0 || a >= n || b >= n) continue;
    const q = b * n + a;
    if (!seen[q] && nav.grid[q]) { seen[q] = 1; stack.push(q); }
  }
}
const near = (x, z, r) => {
  for (let j = Math.max(0, Math.floor((z - r + half) / cell)); j <= Math.min(n - 1, Math.ceil((z + r + half) / cell)); j++)
    for (let i = Math.max(0, Math.floor((x - r + half) / cell)); i <= Math.min(n - 1, Math.ceil((x + r + half) / cell)); i++)
      if (seen[j * n + i] && Math.hypot(-half + i * cell - x, -half + j * cell - z) <= r) return true;
  return false;
};
const def = __isl.def, unreachable = [];
for (const s of def.spots) if (!near(s.x, s.z, (s.r ?? 1.6) * 0.85)) unreachable.push('spot ' + s.id);
for (const f of def.finds) if (!near(f.x, f.z, 0.8)) unreachable.push('find ' + f.id);
for (const p of def.npcs) if (!near(p.x, p.z, 1.8)) unreachable.push('npc ' + p.npc);
const reached = seen.reduce((a, b) => a + b, 0) * cell * cell;
return { map: head + '\n' + rows.join('\n') + `\nwalkable area reached from the spawn: ${reached.toFixed(0)} u²\nunreachable: ${JSON.stringify(unreachable)}` };

// Text map of the ground kinds (1 character per world unit) + heights along the axes.
const t = __isl.terrain, half = __isl.def.half;
const ch = { sea: '~', wet: '-', sand: '.', bank: ':', grass: 'g', path: '#', pad: 'O', pond: 'w' };
const rows = [];
for (let z = -half; z <= half; z += 1) { let s = ''; for (let x = -half; x <= half; x += 1) s += ch[t.kindAt(x, z)] ?? '?'; rows.push(String(z).padStart(4) + ' ' + s); }
const head = '     ' + Array.from({ length: half * 2 + 1 }, (_, i) => Math.abs(i - half) % 10).join('');
return { map: head + '\n' + rows.join('\n') };

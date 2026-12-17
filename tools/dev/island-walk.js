// The game as the kid sees it, standing at ?at=x,z. Reports what is near and whether every
// spot, friend and find can be walked to from the spawn point.
const nav = __isl.nav, sp = __isl.def.spawn;
const reach = (x, z) => { const p = nav.path(sp.x, sp.z, x, z); return !!p && p.length > 0; };
const bad = [];
for (const s of __isl.def.spots) if (reach(s.x, s.z) === false) bad.push('spot ' + s.id);
for (const n of __isl.def.npcs) if (reach(n.x, n.z) === false) bad.push('npc ' + n.npc);
for (const f of __isl.def.finds) if (reach(f.x, f.z) === false) bad.push('find ' + f.id);
return { unreachable: bad, frame: __w.stats ? __w.stats() : null };

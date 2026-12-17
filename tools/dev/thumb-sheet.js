// Contact sheet of item thumbnails, drawn over the page (use with tools/shot.mjs --eval-file).
// window.__sheet = { kind: 'outfit' | 'find' | 'all', slot?: 'head', species?: 'conejito', size?: 96 }
const s = window.__shimu;
const cfg = window.__sheet || {};
s.dev.newGame({ profiles: 1 });
if (cfg.species) {
  // the doll is of the player's species: play as one
  const r = s.actions.createProfile({ name: 'Doll', avatar: { species: cfg.species, fur: '#F4F0FF', belly: '#FFFFFF', accent: '#8FD3F4', eyes: 'dot' } });
  if (r.ok) s.actions.selectProfile(r.value);
  await new Promise(res => setTimeout(res, 600));
}
const data = await import('/src/data/index.ts');
let items = data.CATALOGS.itemList;
if (cfg.kind === 'outfit' || !cfg.kind) items = items.filter(i => i.kind === 'outfit');
else if (cfg.kind === 'find') items = items.filter(i => i.kind === 'find');
if (cfg.slot) items = items.filter(i => i.outfit && i.outfit.slot === cfg.slot);
const size = cfg.size || 96;
const box = document.createElement('div');
box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#FFF6E4;overflow:hidden;display:flex;flex-wrap:wrap;align-content:flex-start;gap:6px;padding:8px;font:11px/1.1 sans-serif;color:#4a3470';
document.body.appendChild(box);
let n = 0;
for (const it of items) {
  const url = await s.world.renderThumb({ kind: 'item', item: it.id, size });
  const cell = document.createElement('div');
  cell.style.cssText = `width:${size + 8}px;text-align:center;background:#fff;border-radius:12px;padding:4px 0 3px;box-shadow:0 2px 0 #e8dcc8`;
  cell.innerHTML = `<img src="${url}" width="${size}" height="${size}" style="display:block;margin:0 auto"><div style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:0 3px">${it.outfit ? it.outfit.slot[0].toUpperCase() + ' · ' : ''}${it.name}</div>`;
  box.appendChild(cell);
  n++;
}
return { items: n };

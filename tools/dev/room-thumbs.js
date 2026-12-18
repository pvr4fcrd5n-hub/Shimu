// Contact sheet of room thumbnails, drawn over the page (use with tools/shot.mjs --eval-file).
// window.__sheet = { kind: 'furniture' | 'style' | 'patterns', size?: 96, standins?: true }
//   furniture  every furniture shape of FURNITURE_MODELS (catalog item when there is one, else a dev item)
//   style      the catalog's wallpapers and floors
//   patterns   every WALL_PATTERNS / FLOOR_PATTERNS entry with sample colours (dev items)
// e.g. echo "window.__sheet={kind:'furniture'}" > /tmp/cfg.js && cat /tmp/cfg.js tools/dev/room-thumbs.js > /tmp/e.js &&
//      node tools/shot.mjs --url "http://127.0.0.1:5241/?fresh=1&debug=1&nosound=1&noui=1" --eval-file /tmp/e.js --out sheet.png --preset tablet
const s = window.__shimu;
const cfg = window.__sheet || {};
s.dev.newGame({ profiles: 1 });
const data = await import('/src/data/index.ts');
const kit = await import('/src/data/modelKit.ts');
const cat = await import('/src/engine/room/catalog.ts');
if (cfg.standins) (await import('/src/dev/roomStandins.ts')).registerStandins();
const size = cfg.size || 96;
const list = [];
if (cfg.kind === 'furniture' || !cfg.kind) {
  const byShape = new Map();
  for (const it of data.CATALOGS.itemList) if (it.kind === 'furniture' && it.furniture && !byShape.has(it.furniture.model)) byShape.set(it.furniture.model, it);
  for (const m of kit.FURNITURE_MODELS) {
    const it = byShape.get(m.id);
    list.push({ id: it ? it.id : cat.devFurnitureItem(m.id, []), label: (it ? '' : '* ') + m.id.replace(/^fu_/, '') + ' · ' + m.kind[0] });
  }
} else if (cfg.kind === 'style') {
  for (const it of data.CATALOGS.itemList) if ((it.kind === 'wall' || it.kind === 'floor') && it.style) list.push({ id: it.id, label: it.name });
} else {
  const wallC = [['#FFF0DA', '#FFC9DA', '#C9E6FF'], ['#E9F7EC', '#A8DDB5', '#FFE08A'], ['#EFE6FF', '#C7B5F5', '#FFC4D6']];
  const floorC = [['#F0CD9C', '#D9AC7A', '#E8BE88'], ['#FFF4E4', '#E9D6F7', '#CFE8FF'], ['#E8F4F0', '#BFE3D5', '#F8E3B8']];
  kit.WALL_PATTERNS.forEach((p, i) => list.push({ id: cat.devStyleItem('wall', p, wallC[i % 3]), label: 'pared · ' + p }));
  kit.FLOOR_PATTERNS.forEach((p, i) => list.push({ id: cat.devStyleItem('floor', p, floorC[i % 3]), label: 'piso · ' + p }));
}
const box = document.createElement('div');
box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#FFF6E4;overflow:hidden;display:flex;flex-wrap:wrap;align-content:flex-start;gap:6px;padding:8px;font:11px/1.1 sans-serif;color:#4a3470';
document.body.appendChild(box);
for (const it of list) {
  const url = await s.world.renderThumb({ kind: 'item', item: it.id, size });
  const cell = document.createElement('div');
  cell.style.cssText = `width:${size + 8}px;text-align:center;background:#fff;border-radius:12px;padding:4px 0 3px;box-shadow:0 2px 0 #e8dcc8`;
  cell.innerHTML = `<img src="${url}" width="${size}" height="${size}" style="display:block;margin:0 auto"><div style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:0 3px">${it.label}</div>`;
  box.appendChild(cell);
}
return { items: list.length };

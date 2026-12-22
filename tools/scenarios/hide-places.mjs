// Escondidas: every hiding place as the player sees it, and how much of the friend shows there.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/hide-places.mjs --out <dir> --preset tablet [--time 21]
// All four casitas are built. For each place of src/data/hide.ts: a friend hides there, the player stands about 6 units away (south
// of it when there is ground), a picture is taken, and rays from the game's camera tell which share of
// the friend is in sight from there and from four other sides. Under 8 % anywhere fails: some part of a
// hidden friend must always show.
// ONLY=log,rock looks at some places; WHO=mimi hides that friend everywhere (default: they take turns).
const FRIENDS = ['castor', 'tito', 'luna', 'mora', 'coco', 'tula', 'brisa', 'mimi'];
const MIN = 0.08;
const out = process.argv[process.argv.indexOf('--out') + 1];

export default async function ({ page, s, wait, log }) {
  const fails = [];
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 4 }));
  await wait(1200);
  await page.addStyleTag({ content: '.app-root{opacity:0}' });
  const only = (process.env.ONLY ?? '').split(',').filter(Boolean);
  const places = (await s(x => x.dev.hide.places())).filter(p => !only.length || only.includes(p.id));
  const size = page.viewportSize();
  let i = 0;
  for (const p of places) {
    const who = process.env.WHO || FRIENDS[i % FRIENDS.length];
    await s((x, a) => x.dev.hide.show(a[0], a[1]), [p.id, who]);
    const seen = [];
    let share = 0;
    for (const [k, [dx, dz]] of [[0.6, 5.6], [3, 1.2], [-3, 1.2], [1.5, -2.8], [0.4, 2]].entries()) {
      await s((x, a) => x.dev.teleport(a[0], a[1]), [p.x + dx, p.z + dz]);
      await wait(k ? 260 : 900);
      const v = await s((x, id) => {
        const w = x.world, st = w.debug.stage(), isl = w.debug.island(), cam = st.camera;
        const a = w.friends.find(f => f.id === id).actor, ray = w.ray, from = cam.position, V = from.constructor;
        cam.updateMatrixWorld(); a.critter.root.updateMatrixWorld(true);
        const pts = [];
        a.critter.root.traverse(o => {
          if (!o.isMesh || !o.visible || o === a.critter.blob) return;
          const g = o.geometry.getAttribute('position'), n = Math.max(1, Math.floor(g.count / 3));
          for (let j = 0; j < g.count; j += n) pts.push(new V().fromBufferAttribute(g, j).applyMatrix4(o.matrixWorld));
        });
        let ok = 0;
        const dir = new V(), eye = new V();
        const shown = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
        for (const q of pts) {
          dir.copy(q).sub(from);
          const far = dir.length();
          dir.normalize();
          // the first stretch is empty air: starting closer keeps the rays cheap
          eye.copy(from);
          ray.set(eye, dir); ray.near = 1; ray.far = far - 0.12;
          // (light beams, soft shadows and the props that are put away hide nothing)
          if (!ray.intersectObject(isl.group, true).some(h => !h.object.material.transparent && shown(h.object))) ok++;
        }
        ray.near = 0; ray.far = Infinity;
        return { share: ok / pts.length, d: Math.hypot(w.debug.player().x - a.x, w.debug.player().z - a.z) };
      }, who);
      seen.push(v.share);
      if (!k) {
        share = v.share;
        const cw = Math.min(size.width, 860), ch = Math.min(size.height, 700);
        await page.screenshot({ path: `${out}/${String(i).padStart(2, '0')}-${p.near}-${p.id}.png`, clip: { x: (size.width - cw) / 2, y: Math.max(0, (size.height - ch) / 2 - 60), width: cw, height: ch } });
      }
    }
    const low = Math.min(...seen);
    const bad = low < MIN;
    if (bad) fails.push(p.id);
    log(`${bad ? 'FAIL' : 'ok  '} ${p.near} ${p.id.padEnd(13)} ${who.padEnd(7)} ${Math.round(share * 100)} % in sight, sides ${seen.slice(1).map(v => Math.round(v * 100)).join(' ')}  "${p.en}"`);
    i++;
  }
  await s(x => x.dev.hide.show(null));
  if (fails.length) throw new Error('hardly in sight: ' + fails.join(', '));
}

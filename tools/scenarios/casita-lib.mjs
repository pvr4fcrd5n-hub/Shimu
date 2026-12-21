// Helpers shared by the casita scenarios: real finger touches on the 3D room through CDP (as
// tools/dev/room-touch.mjs does), where pieces are on screen, free spots by the real rules.
// The free spots come from the source files, so these scenarios need the dev server (`npm run dev`),
// not the built site (`npm run site:dev`).
export function roomHelpers({ page, s, wait, log }) {
  let cdp = null;
  const session = async () => (cdp ??= await page.context().newCDPSession(page));
  const touch = async (type, x, y) => (await session()).send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }] });
  const h = {
    fails: [],
    report() {
      log(h.fails.length ? `${h.fails.length} check(s) FAILED: ${h.fails.join(' | ')}` : 'all checks passed');
      if (h.fails.length) throw new Error('checks failed: ' + h.fails.join(' | '));
    },
    /** A finger: down at a, slide to b in steps (holding a moment), up. */
    async drag(a, b, { steps = 14, hold = 250 } = {}) {
      await touch('touchStart', a.x, a.y);
      await wait(60);
      for (let k = 1; k <= steps; k++) { await touch('touchMove', a.x + (b.x - a.x) * k / steps, a.y + (b.y - a.y) * k / steps); await wait(35); }
      await wait(hold);
      await touch('touchEnd');
    },
    async fingerTap(p) { await touch('touchStart', p.x, p.y); await wait(70); await touch('touchEnd'); },
    /** The stack, the room ui slice, the active player's room. */
    state: () => s(x => {
      const st = x.store.get(), p = st.profiles[st.activeProfile];
      const u = x.ui.get();
      return { stack: u.stack.map(e => e.id + (e.props && e.props.owner ? ':' + e.props.owner : '')), room: u.room && { place: u.room.place, edit: u.room.edit, selected: u.room.selected, insets: u.room.insets }, curtain: u.curtain, mode: x.world.mode(), placed: p ? p.world.room.placed.length : null, wall: p && p.world.room.wall, floor: p && p.world.room.floor, near: u.near && u.near.label, pos: x.world.playerPos() };
    }),
    async walkToLot(id) {
      await s((x, id) => x.world.walkTo({ kind: 'spot', id, service: 'home' }, { interact: false }), id);
      await wait(700);
    },
    /** The celebration cards (levels, letters) that gifts bring. */
    async clearCards() { for (let i = 0; i < 24; i++) { await wait(150); await s(x => x.ui.get().moments.length && x.ui.nextMoment()); } await wait(500); },
    /** Until the curtain opens on that place ('house' | 'garden'); true = the 3D room shows it too. */
    async waitPlace(place) {
      for (let i = 0; i < 40; i++) { await wait(150); const st = await h.state(); if (st.room?.place === place && st.curtain === null) break; }
      await wait(900);
      return s((x, place) => x.ui.get().room?.place === place && x.world.debug.room().debugInfo().outdoor === (place === 'garden'), place);
    },
    /** The door of the 3D room (or of the house, seen from the garden) on screen. */
    door: () => s(x => { const v = x.world.debug.room(), d = v.debugInfo().door; return v.screenOf(d.x, d.y, d.z); }),
    async waitRoom() {
      for (let i = 0; i < 30; i++) { await wait(200); const st = await h.state(); if (st.stack.some(e => e.startsWith('room')) && st.curtain === null) break; }
      await wait(900);
    },
    async waitIsland() {
      for (let i = 0; i < 30; i++) { await wait(200); const st = await h.state(); if (!st.stack.length && st.curtain === null) break; }
      await wait(700);
    },
    /** Screen position of a room piece as the 3D room shows it. */
    pieceAt: uid => s((x, uid) => { const v = x.world.debug.room(); const p = v.debugInfo().pieces.find(q => q.uid === uid); return p ? v.screenOf(p.x, p.y + 0.05, p.z) : null; }, uid),
    pieces: () => s(x => x.world.debug.room().debugInfo().pieces),
    placedPiece: uid => s((x, uid) => { const st = x.store.get(); return x.ui.get().room?.place === 'garden' ? st.profiles[st.activeProfile].world.garden.placed.find(p => p.uid === uid) ?? null : st.profiles[st.activeProfile].world.room.placed.find(p => p.uid === uid) ?? null; }, uid),
    /** A free spot for a standing piece within `maxD` cells of where it is, by the real rules. */
    freeSpotFor: (uid, maxD) => page.evaluate(async ([uid, maxD]) => {
      const r = await import('/src/core/room.ts'), c = await import('/src/engine/room/catalog.ts');
      const x = window.__shimu, st = x.store.get(), room = x.ui.get().room?.place === 'garden' ? st.profiles[st.activeProfile].world.garden : st.profiles[st.activeProfile].world.room;
      const m = room.placed.find(p => p.uid === uid), items = c.roomItems();
      let best = null, bd = -1;
      for (let z = 0; z < room.size; z++) for (let x = 0; x < room.size; x++) {
        const p = { item: m.item, x, z, rot: m.rot };
        if (!r.canPlace(room, items, p, uid).ok) continue;
        const d = Math.hypot(x - m.x, z - m.z);
        if (d > bd && d <= maxD) { bd = d; best = { x, z }; }
      }
      return best;
    }, [uid, maxD]),
    /** Screen point of the middle of a piece's footprint if it stood at cell (x, z). */
    cellScreen: (uid, at) => page.evaluate(async ([uid, at]) => {
      const c = await import('/src/engine/room/catalog.ts');
      const x = window.__shimu, st = x.store.get(), room = x.ui.get().room?.place === 'garden' ? st.profiles[st.activeProfile].world.garden : st.profiles[st.activeProfile].world.room;
      const m = room.placed.find(p => p.uid === uid), spec = c.pieceInfo(m.item).spec;
      const v = window.__shimu.world.debug.room(), pc = v.debugInfo().pieces.find(q => q.uid === uid);
      const sw = m.rot % 2 ? spec.d : spec.w, sd = m.rot % 2 ? spec.w : spec.d;
      return v.screenOf((at.x + sw / 2) * 0.5, pc.y + 0.05, (at.z + sd / 2) * 0.5);
    }, [uid, at]),
  };
  return h;
}

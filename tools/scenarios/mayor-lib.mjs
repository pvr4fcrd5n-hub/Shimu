// Shared helpers for the mayor-*.mjs scenarios (Mis metas + the older player's parts of Zona de papás).
// Not a scenario itself. Every functional step is a real touch (tools/play.mjs `tap` checks with
// elementFromPoint); `s(...)` is only used to SET UP state and to READ the save.
export const PIN = '2580';

export function makeKit(api) {
  const { page, tap, s, wait, log, shot } = api;
  let fails = 0;
  const check = (name, ok, detail = '') => {
    if (!ok) fails++;
    console.log(`${ok ? '  PASS' : '  FAIL'}  ${name}${detail ? '  → ' + detail : ''}`);
  };
  const done = () => { if (fails) throw new Error(`${fails} check(s) failed`); };

  /** Three players, the third ('grande') active, a PIN already set (setup only). */
  const setup = async ({ who = 2 } = {}) => {
    await s(x => x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'grande'] }));
    // Lumi's welcome is a different feature: mark it seen for every player so the island is clear
    await s(x => { for (const id of x.store.get().order) { x.actions.selectProfile(id); x.actions.setBeat('intro'); } });
    await s((x, i) => { x.actions.selectProfile(x.store.get().order[i]); x.actions.claimDailyGift(); }, who);
    await s((x, pin) => { x.actions.setPin(pin); x.actions.completeSetup(); }, PIN);
    await s(x => x.ui.home());
    await wait(900);
  };

  /** Scroll like a finger would, then tap. */
  const press = async (target, o = {}) => {
    const loc = typeof target === 'string' ? page.getByRole('button', { name: target, exact: o.exact ?? false }).first() : target;
    await loc.waitFor({ state: 'visible', timeout: o.timeout ?? 8000 });
    await loc.evaluate(el => { const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > window.innerHeight - 90 || r.left < 8 || r.right > window.innerWidth - 8) el.scrollIntoView({ block: 'center', inline: 'center' }); });
    await wait(450);
    // a toast can be over the button for a moment: a child would wait for it to leave
    for (let i = 0; ; i++) {
      try { await tap(loc, o); break; } catch (e) { if (i >= 3 || !/k-toast/.test(String(e))) throw e; await wait(1500); }
    }
  };

  const top = () => s(x => x.ui.state().stack.map(e => e.id));
  const closeAll = async () => { await s(x => x.ui.home()); await wait(500); };

  /** HUD dock → Mi día. */
  const openDay = async () => {
    await closeAll();
    await press(page.locator('.app-frame, body').first().getByRole('button', { name: 'Mi día' }).first());
    await wait(700);
  };
  const scrollToText = async (text) => {
    await page.evaluate(t => {
      const el = [...document.querySelectorAll('.s-quests__group-title, .s-quests__addgoal, .s-quests__card')].find(e => e.textContent.includes(t));
      if (el) el.scrollIntoView({ block: 'start' });
    }, text);
    await wait(350);
  };
  const quest = (title) => page.locator('[data-qid]').filter({ hasText: title }).first();
  const sheet = () => page.locator('.k-sheet').last();

  /** HUD avatar → Menu → Zona de papás → PIN pad, all by touch. */
  const openParent = async (pageName) => {
    await closeAll();
    await press(page.getByRole('button', { name: /Abrir menú/ }).first());
    await press('Zona de papás');
    await wait(500);
    for (const d of PIN) await press(page.locator('.k-pin__key').filter({ hasText: new RegExp(`^${d}$`) }).first(), { after: 200 });
    await wait(900);
    if (pageName) await parentNav(pageName);
  };
  const parentNav = async (label) => {
    const loc = page.locator('[role=tab]:visible, .s-parent__rail-btn:visible').filter({ hasText: label }).first();
    await press(loc);
    await wait(500);
  };
  /** Menu → Cambiar de jugador → pick the player by name. */
  const switchTo = async (name) => {
    await closeAll();
    await press(page.getByRole('button', { name: /Abrir menú/ }).first());
    await press('Cambiar de jugador');
    await wait(700);
    await press(page.getByRole('button', { name: new RegExp(name) }).first());
    await wait(1200);
    await closeAll();
  };

  /** Read the save: the active (or named) player and the family tasks. */
  const read = (pidIndex) => s((x, i) => {
    const st = x.store.get();
    const pid = i === null ? st.activeProfile : st.order[i];
    const p = st.profiles[pid];
    const own = Object.values(st.family.tasks).filter(t => t.source === 'self').map(t => ({ title: t.title, effort: t.effort, sched: t.schedule.kind, tod: t.timeOfDay || null, needsApproval: t.needsApproval, who: t.assignees, id: t.id }));
    return {
      name: p.name, stage: p.stage, pearls: p.wallet.pearls, stars: p.wallet.stars,
      quests: p.day.quests.filter(q => q.kind === 'life').map(q => ({ title: q.title, status: q.status, self: !!q.self, id: q.id })),
      own, opt: st.family.options.selfTasksNeedApproval, tasks: Object.keys(st.family.tasks).length,
    };
  }, pidIndex === undefined ? null : pidIndex);

  const ownInfo = (pidIndex) => s((x, i) => {
    const st = x.store.get();
    const pid = i === null ? st.activeProfile : st.order[i];
    const o = x.selectors.ownTasks(st, x.app.game.env(), pid);
    return { allowed: o.allowed, canAdd: o.canAdd, active: o.active, addedToday: o.addedToday, maxActive: o.maxActive, maxPerDay: o.maxPerDay, needsApproval: o.needsApproval, titles: o.tasks.map(t => t.task.title + ' [' + t.repeat + ']'), };
  }, pidIndex === undefined ? null : pidIndex);

  return { check, done, setup, press, top, closeAll, openDay, scrollToText, quest, sheet, openParent, parentNav, switchTo, read, ownInfo };
}

// Android back (history back) inside a casita: while decorating it means ¡Listo! (the room stays
// open), then it leaves behind the clouds — the same road as the buttons and the Escape key.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/casita-back.mjs --out <dir> [--preset tablet]
import { roomHelpers } from './casita-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  await wait(600);
  await s(x => {
    x.dev.newGame({ profiles: 1, names: ['Luna'] });
    x.dev.furnish(8);
    x.ui.home();
    while (x.ui.get().moments.length) x.ui.nextMoment();
  });
  await wait(1200);
  await R.walkToLot('home');
  await tap('Entrar');
  await R.waitRoom();
  await tap('Decorar');
  await wait(800);
  let st = await R.state();
  ok('decorating', st.stack.join() === 'room' && st.room.edit === true, JSON.stringify(st.room));
  await page.evaluate(() => history.back());
  await wait(700);
  st = await R.state();
  await shot('back-while-decorating');
  ok('back while decorating = ¡Listo!: the room stays open', st.stack.join() === 'room' && st.room.edit === false, JSON.stringify({ stack: st.stack, room: st.room }));
  await page.evaluate(() => history.back());
  await wait(250);
  st = await R.state();
  await shot('back-in-room');
  ok('a second back leaves behind the clouds', st.curtain !== null || st.stack.length === 0, JSON.stringify({ stack: st.stack, curtain: st.curtain }));
  await R.waitIsland();
  st = await R.state();
  ok('…and the player is back on the island', st.stack.length === 0 && st.mode === 'explore', JSON.stringify(st.stack));
  // the guard entry is still there: one more back does not leave the game
  await page.evaluate(() => history.back());
  await wait(500);
  ok('the game is still open after another back', await page.evaluate(() => window.__ready === true && location.pathname === '/'));
  if (R.fails.length) throw new Error('checks failed: ' + R.fails.join('; '));
  log('all checks passed');
}

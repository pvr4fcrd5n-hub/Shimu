// Long words: a 12-letter player name and the longest prompt and option of each pack, on screen.
// The lesson is played with real taps until the target item shows, then a picture (and the
// summary, where the name appears in the teacher's line). Overflow is checked in the page.
// Run: node tools/play.mjs --port 5262 --stub --scenario tools/scenarios/lesson-long.mjs --out <dir> [--preset tablet]
import { lessonHelpers } from './lesson-lib.mjs';

const TARGETS = [
  // [packId, skill ref, item key, why]
  ['ingles-inicio', 'ingles-inicio/saludos/saludos', 'ingles-inicio/sal-morning', 'prompt'],
  ['ingles-inicio', 'ingles-inicio/la-hora/en-punto-y-media', 'ingles-inicio/time-half-six', 'option'],
  ['ingles-grande', 'ingles-grande/the-time/past-and-to', 'ingles-grande/tm-number', 'prompt'],
  ['ingles-grande', 'ingles-grande/routines/my-day', 'ingles-grande/rt-sort', 'option'],
  ['lectura-grande', 'lectura-grande/comprension/las-tortugas', 'lectura-grande/tort-regresan', 'prompt'],
  ['lectura-grande', 'lectura-grande/comprension/el-faro', 'lectura-grande/faro-frase', 'option'],
  ['mate-grande', 'mate-grande/problemas/problemas-cortos', 'mate-grande/pr-two-shells', 'prompt'],
];

export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  const name = 'Lunaestrella'; // 12 letters
  await h.newFamily({ names: [name, 'Sol', 'Mar'], stages: ['grande', 'peque', 'grande'], who: Number(process.env.WHO ?? 0) });

  /** Elements of the lesson whose content spills out sideways (text cut or running off the card). */
  const overflow = () => page.evaluate(() => {
    const bad = [];
    const vw = document.documentElement.clientWidth;
    for (const el of document.querySelectorAll('.s-lesson *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || getComputedStyle(el).visibility === 'hidden') continue;
      if (r.right > vw + 1 || r.left < -1) {
        if (el.closest('.k-confetti, .k-burst, .k-reward-burst, [class*="confetti"], [class*="burst"]')) continue;
        bad.push(`${el.tagName}.${String(el.className).slice(0, 40)} ${Math.round(r.left)}..${Math.round(r.right)}`);
      }
    }
    return bad.slice(0, 5);
  });

  let found = 0;
  for (const [packId, skill, key, why] of TARGETS) {
    await s((x, o) => x.dev.lesson({ packId: o.packId, skills: [o.skill], mode: 'review', questions: 20 }), { packId, skill });
    await wait(700);
    let seen = false;
    for (let n = 0; n < 60 && !seen; n++) {
      if (await page.locator('.s-lsum').count()) break;
      const c = await h.cur();
      if (c.kind === 'teach') { await tap('¡Entendido!'); continue; }
      if (c.kind !== 'question') { await wait(300); continue; }
      if (await page.getByRole('button', { name: 'Ya lo leí' }).count()) { await tap('Ya lo leí'); continue; }
      if (c.answered) { await tap('Seguir', { exact: true }); continue; }
      if (c.key === key) {
        seen = true; found++;
        await wait(400);
        await shot(`long-${why}-${key.split('/')[1]}`);
        const bad = await overflow();
        h.check(!bad.length, `${key}: nothing spills sideways ${bad.join(' | ')}`);
        await h.answer(c, { wrong: true });
        await wait(400);
        await shot(`long-${why}-${key.split('/')[1]}-fb`);
        const bad2 = await overflow();
        h.check(!bad2.length, `${key} (feedback): nothing spills sideways ${bad2.join(' | ')}`);
        break;
      }
      log('  shown', c.key);
      await h.answer(c);
      await tap('Seguir', { exact: true });
    }
    h.check(seen, `${key} was shown`);
    if (await page.locator('.s-lsum').count()) { await tap('¡Listo!'); continue; }
    await tap('Salir de la lección');
    await tap('Salir', { exact: true });
  }
  log('targets seen', found, 'of', TARGETS.length);

  // the name in the teacher's lines: a short practice to the end
  await s(x => x.dev.lesson({ packId: 'ingles-grande', skills: ['ingles-grande/numbers/teen-or-ty'], mode: 'review', questions: 4 }));
  await wait(700);
  await h.playLesson({});
  await wait(2400);
  await shot('long-name-summary');
  h.check(await page.getByText(name, { exact: false }).count() > 0, 'the summary greets the player by name');
  const bad3 = await overflow();
  h.check(!bad3.length, 'summary: nothing spills sideways ' + bad3.join(' | '));
  h.report();
}

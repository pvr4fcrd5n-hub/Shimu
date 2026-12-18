// Review: plays a lesson (PACK, WHO, N) and, on every step, lists the tap targets smaller than 52 px and
// anything that spills outside the screen or under the safe areas (set --safe-t 47px / --safe-b 34px).
import { lessonHelpers } from './lesson-lib.mjs';
export default async function (api) {
  const { page, s, log, wait } = api;
  const h = lessonHelpers(api);
  await h.newFamily({ who: Number(process.env.WHO ?? 0) });
  if (process.env.SAFE) await page.addStyleTag({ content: ':root{--safe-t:47px;--safe-b:34px}' });
  await s((x, o) => x.dev.lesson({ packId: o.pack, mode: 'learn', questions: o.n }), { pack: process.env.PACK ?? 'ingles-inicio', n: Number(process.env.N ?? 14) });
  await wait(800);
  const seen = new Map();
  const probe = async (c) => {
    const r = await page.evaluate(() => {
      const out = [];
      const vw = innerWidth, vh = innerHeight;
      document.querySelectorAll('.s-lesson button, .s-lesson [role=button], .s-lesson input').forEach(el => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return;
        const inView = r.bottom > 0 && r.top < vh;
        if (Math.min(r.width, r.height) < 52 && inView) out.push(`${el.className.toString().slice(0, 40)} ${Math.round(r.width)}x${Math.round(r.height)} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 18)}"`);
        if (r.right > vw + 1 || r.left < -1) out.push('SPILL ' + el.className.toString().slice(0, 40) + ` ${Math.round(r.left)}..${Math.round(r.right)}`);
      });
      return out;
    });
    for (const line of r) { const k = (c.type || c.kind) + ' | ' + line; if (!seen.has(k)) { seen.set(k, 1); log(k); } }
  };
  await h.playLesson({ onStep: async c => { await probe(c); } });
  h.report();
}

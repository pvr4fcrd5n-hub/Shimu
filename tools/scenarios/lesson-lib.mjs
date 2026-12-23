// Helpers shared by the lesson scenarios. The child's moves are REAL taps (play.mjs `tap`, which
// hit-tests the middle of the target); the page is only read: the lesson draft in local storage
// (plan + run snapshot, saved after every step) says which step is on screen and what is right.
export function lessonHelpers(api0) {
  const { page, s, tap, wait, log, shot } = api0;
  const fails = [];
  const h = {
    fails,
    check(ok, what) { if (!ok) { fails.push(what); log('CHECK FAILED: ' + what); } },
    report() {
      log(fails.length ? `${fails.length} check(s) FAILED: ${fails.join(' | ')}` : 'all checks passed');
      if (fails.length) throw new Error('checks failed: ' + fails.join(' | '));
    },

    /** New family: Luna, Sol (peque) and Mar (grande) unless told otherwise; `who` = index of the player to select. */
    async newFamily({ names = ['Luna', 'Sol', 'Mar'], stages = ['peque', 'peque', 'grande'], who = 0 } = {}) {
      await s((x, o) => x.dev.newGame({ profiles: o.names.length, names: o.names, stages: o.stages }), { names, stages });
      await wait(300);
      await s((x, who) => { const st = x.store.get(); x.actions.selectProfile(st.order[who]); x.ui.home(); }, who);
      await wait(300);
    },

    /** The step on screen, read from the draft: kind, the question, its presentation and the right answer. */
    cur: () => s(x => {
      const st = x.store.get();
      const pid = st.activeProfile;
      const raw = localStorage.getItem('shimu.lesson.' + pid);
      if (!raw) return { kind: 'none' };
      const d = JSON.parse(raw);
      const plan = d.plan, snap = d.snapshot;
      if (!snap) return { kind: 'none' };
      const prog = { done: Math.min(snap.teachIndex, plan.teach.length) + snap.items.filter(i => i.final).length, total: plan.teach.length + plan.items.length };
      // the same rule as run.ts: some cards wait until their questions are about to begin
      const from = plan.teachAt?.[snap.teachIndex] ?? 0;
      if (snap.teachIndex < plan.teach.length && !snap.answered && (!snap.queue.length || from <= 0 || snap.queue[0] >= from)) return { kind: 'teach', prog, mode: plan.mode };
      if (!snap.queue.length) return { kind: 'done', prog, mode: plan.mode };
      const idx = snap.queue[0];
      const item = plan.items[idx];
      const q = item.question;
      const correct = x.learning.checkAnswer(q, '__nothing__').correct;
      return { kind: 'question', idx, key: item.key, type: q.type, q, p: snap.presentation, correct, answered: snap.answered, prog, mode: plan.mode, passage: q.passage || null, key2: d.key };
    }),

    /** Mastery, quests and wallet of the active player (to prove nothing is counted twice). */
    save: () => s(x => {
      const st = x.store.get();
      const p = st.profiles[st.activeProfile];
      const quests = p.day.quests.filter(q => q.kind === 'study').map(q => ({ id: q.id, status: q.status, stars: q.result ? q.result.stars : null, grade: q.result ? q.result.grade : null, title: q.title }));
      const items = Object.fromEntries(Object.entries(p.learning.items).map(([k, m]) => [k, { seen: m.seen, right: m.right, wrong: m.wrong, box: m.box }]));
      return { pearls: p.wallet.pearls, stars: p.wallet.stars, quests, items, sessions: p.learning.sessions.length, taught: Object.keys(p.learning.taught), extra: p.day.extraSessions, stage: p.stage };
    }),

    stack: () => s(x => x.ui.get().stack.map(e => e.id)),

    /** Tap the tiles/cards that give the right answer (or a wrong one), then "Comprobar". */
    async answer(c, { wrong = false, submit = true } = {}) {
      const p = c.p, q = c.q, R = c.correct;
      // a child scrolls to reach a tile below the fold: bring it into view, then tap it for real
      const tap = async (loc, o) => {
        if (typeof loc !== 'string') await loc.evaluate(el => el.scrollIntoView({ block: 'nearest' })).catch(() => {});
        return api0.tap(loc, o);
      };
      const nth = (sel, i) => page.locator(sel).nth(i);
      switch (c.type) {
        case 'mcq': {
          const right = p.order.indexOf(R);
          const d = wrong ? (right + 1) % p.options.length : right;
          await tap(nth('.s-lmcq__cell .s-lopt', d));
          break;
        }
        case 'tf':
          await tap(page.locator((R !== wrong) ? '.s-ltf__card.is-true' : '.s-ltf__card.is-false'));
          break;
        case 'match': {
          const n = p.left.length;
          for (let i = 0; i < n; i++) {
            let d = p.rightOrder.indexOf(R[i]);
            if (wrong) d = p.rightOrder.indexOf(R[(i + 1) % n]);
            await tap(nth('.s-lmatch__card', i), { after: 200 });
            await tap(nth('.s-lmatch__card', n + d), { after: 250 });
          }
          break;
        }
        case 'order': {
          const used = new Set();
          const want = wrong ? [...R].reverse() : R;
          for (const t of want) {
            const d = p.tokens.findIndex((x, i) => x === t && !used.has(i));
            used.add(d);
            await tap(nth('.s-lorder .s-lpool .s-ltile', d), { after: 220 });
          }
          break;
        }
        case 'fill': {
          if (p.bank) {
            const used = new Set();
            for (const t of R) {
              let d = p.bank.findIndex((x, i) => x === t && !used.has(i));
              if (wrong) d = p.bank.findIndex((x, i) => x !== t && !used.has(i));
              used.add(d);
              await tap(nth('.s-lfill .s-lpool .s-ltile', d), { after: 220 });
            }
          } else {
            for (let i = 0; i < R.length; i++) {
              await tap(nth('.s-lfill__input', i), { after: 150 });
              await page.keyboard.type(wrong ? 'zzz' : String(R[i]), { delay: 20 });
            }
          }
          break;
        }
        case 'spell': {
          if (p.typing) {
            await tap(page.locator('.s-lspell__input'), { after: 150 });
            await page.keyboard.type(wrong ? 'zzz' : R, { delay: 20 });
          } else {
            const letters = [...R].filter((ch, i) => p.slots[i] === null);
            const used = new Set();
            const seq = letters.map(ch => { const d = p.tiles.findIndex((x, i) => x === ch && !used.has(i)); used.add(d); return d; });
            if (wrong) { const extra = p.tiles.findIndex((x, i) => !used.has(i)); if (extra >= 0) seq[0] = extra; else seq.reverse(); }
            for (const d of seq) await tap(nth('.s-lpool--letters .s-ltile', d), { after: 160, small: true });
          }
          break;
        }
        case 'number': {
          const v = wrong ? (R + 1) : R;
          let str = String(v).replace('-', '−');
          // a sum in columns is written in its boxes from the units to the left, as on paper
          if (q.visual && q.visual.kind === 'column') str = [...str].reverse().join('');
          for (const ch of str) {
            const label = ch === '−' ? 'Menos' : ch === '.' ? 'Punto' : ch;
            await tap(page.locator(`.s-lkey[aria-label="${label}"]`), { after: 120 });
          }
          break;
        }
        case 'sort': {
          const n = p.items.length;
          for (let d = 0; d < n; d++) {
            const g = wrong ? 0 : R[p.itemOrder[d]];
            await tap(page.locator('.s-lsort__pool .s-ltile').first(), { after: 180 });
            await tap(nth('.s-lbasket__head', g), { after: 220 });
          }
          if (wrong && p.labels.length > 1) {
            // everything in the first basket is surely wrong (every basket has items)
          }
          break;
        }
        case 'memory': {
          const byPair = {};
          p.cards.forEach((cd, i) => { (byPair[cd.pair] ??= []).push(i); });
          for (const [a, b] of Object.values(byPair)) {
            await tap(nth('.s-lmem__card', a), { after: 120 });
            await tap(nth('.s-lmem__card', b), { after: 650 });
          }
          await wait(900);
          return;
        }
      }
      // the lesson ignores a big-button tap that comes within 650 ms of the one before (a double-tap
      // guard): a robot that answers a one-tap question right after "Seguir" would be ignored
      if (submit) { await wait(700); await tap('Comprobar', { exact: true }); }
    },

    /** Play the whole lesson: right answers (or `wrong` ones), teach cards and readings; screenshots on the way. */
    async playLesson({ wrong = false, shots = false, tag = 'l', maxSteps = 80, onStep } = {}) {
      const seen = new Set();
      let steps = 0;
      for (; steps < maxSteps; steps++) {
        const stack = await h.stack();
        if (!stack.includes('lesson')) { log('lesson closed'); return steps; }
        if (await page.locator('.s-lsum').count()) { log(`summary after ${steps} steps`); return steps; }
        const c = await h.cur();
        if (onStep) await onStep(c, steps);
        if (c.kind === 'teach') {
          if (shots && !seen.has('teach')) { seen.add('teach'); await shot(`${tag}-teach`); }
          await tap('¡Entendido!');
          continue;
        }
        if (c.kind !== 'question') { await wait(400); continue; }
        if (await page.getByRole('button', { name: 'Ya lo leí' }).count()) {
          if (shots && !seen.has('read')) { seen.add('read'); await shot(`${tag}-reading`); }
          await tap('Ya lo leí');
          continue;
        }
        if (!c.answered) {
          await wait(250);
          if (shots && !seen.has(c.type)) { await shot(`${tag}-${c.type}`); }
          await h.answer(c, { wrong });
          await wait(350);
        }
        if (shots && !seen.has(c.type)) { seen.add(c.type); await shot(`${tag}-${c.type}-fb`); }
        await tap('Seguir');
        await wait(250);
      }
      return steps;
    },
  };
  return h;
}

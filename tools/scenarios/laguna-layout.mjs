/** For the scenarios of Laguna Cristal's games: what can be tapped is whole, big enough and not covered; no small or cut text. */
export async function layoutFaults(page, root, { skip = '', scroll = '' } = {}) {
  return page.evaluate(({ root, skip, scroll }) => {
    const out = [], text = b => (b.getAttribute('aria-label') || b.textContent).slice(0, 30), hit = (a, b, by) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > by && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > by;
    const vis = [...document.querySelectorAll(`${root} button`)].filter(b => b.getBoundingClientRect().width > 0 && !(skip && b.matches(skip)) && !(scroll && b.closest(scroll)));
    for (const b of vis) { const r = b.getBoundingClientRect(); if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${text(b)} is cut`); if (Math.min(r.width, r.height) < 51.5) out.push(`${text(b)} is ${Math.round(r.width)}x${Math.round(r.height)}`); }
    for (const [i, a] of vis.entries()) for (const b of vis.slice(i + 1)) if (hit(a.getBoundingClientRect(), b.getBoundingClientRect(), 4)) out.push(`${text(a)} over ${text(b)}`);
    for (const c of document.querySelectorAll(`${root} .cz-card, ${root} .s-chimes__panel`)) { if (c.scrollHeight > c.clientHeight + 1 && getComputedStyle(c).overflowY !== 'visible') out.push(`a card scrolls (${c.scrollHeight} > ${c.clientHeight})`); const r = c.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight + 1) out.push(`a card is cut (${Math.round(r.top)} … ${Math.round(r.bottom)})`); }
    for (const e of document.querySelectorAll(`${root} .k-btn__label, ${root} b, ${root} h1, ${root} h2 span, ${root} .s-chimes__now p`)) if (e.clientWidth && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth)) out.push(`"${e.textContent.slice(0, 30)}" does not fit`);
    for (const e of document.querySelectorAll(`${root} p, ${root} header > *`)) { const r = e.getBoundingClientRect(); if (r.width && !e.matches('.cz-shout') && (r.left < -0.5 || r.right > innerWidth + 0.5)) out.push(`"${e.textContent.slice(0, 24)}" is cut`); }
    for (const e of document.querySelectorAll(`${root} *`)) if ([...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && !e.closest('[aria-hidden="true"], svg') && parseFloat(getComputedStyle(e).fontSize) < (e.matches('.s-agua__jars b') ? 13.9 : 16.9) && !e.matches('.s-chimes__bit i, .s-chimes__name small')) out.push(`small text "${e.textContent.slice(0, 20)}"`);
    for (const e of document.querySelectorAll(`${root} .k-btn__label`)) { const b = e.closest('button').getBoundingClientRect(), r = e.getBoundingClientRect(); if (r.width && (r.left < b.left + 1 || r.right > b.right - 1)) out.push(`"${e.textContent.slice(0, 24)}" sticks out of its button`); }
    return [...new Set(out)];
  }, { root, skip, scroll });
}

export default async function ({ page, shot, tap, s, wait, log }) {
  await wait(800);
  const dump = () => page.evaluate(() => [...document.querySelector('.app-root').children].map(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return `${e.className.slice(0, 44).padEnd(44)} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} pe=${cs.pointerEvents} z=${cs.zIndex} pos=${cs.position}`; }));
  log('creator:\n  ' + (await dump()).join('\n  '));
  await s(x => x.dev.newGame({ profiles: 2 }));
  await wait(1500);
  log('island:\n  ' + (await dump()).join('\n  '));
  log('sheets order:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('style')].map(st => (st.getAttribute('data-vite-dev-id') || '').split('/src/')[1]).filter(Boolean))));
}

// Hiring through the UI (muted, phone then desktop): node tools/staff-ui.mjs [url] [outdir]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:5391/play/lemonade-stand/';
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--mute-audio'] });
const errors = [];
for (const [label, vp] of [['phone', { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }], ['desktop', { viewport: { width: 1280, height: 800 } }]]) {
  const page = await (await browser.newContext(vp)).newPage();
  page.on('pageerror', (e) => errors.push(label + ': ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ': ' + m.text()); });
  await page.goto(url);
  // a v1.4 save: park with one plain helper (count only), cookies owned
  await page.evaluate(() => localStorage.setItem('lemonade-stand:save', JSON.stringify({ mode: 'season', seed: 21, day: 11, cash: 600, rep: 65, owned: { corner: true, park: true }, stands: { corner: { open: true, helpers: 0 }, park: { open: true, helpers: 1 } }, here: 'corner', cookies: { owned: true, on: true, price: 0.75 }, inv: { cookies: 30 } })));
  await page.reload();
  const click = (sel) => (label === 'phone' ? page.tap(sel) : page.click(sel));
  await click('#tContinue');
  await click('[data-tab="recipe"]');
  console.log(label, 'profit line:', await page.evaluate(() => [...document.querySelectorAll('.stat-line')].map((e) => e.innerText.replace(/\s+/g, ' ')).filter((t) => /Expected/.test(t)).join(' | ')));
  await click('[data-tab="stands"]');
  await click('[data-hire="park"]');
  await page.screenshot({ path: `${out}/staff-${label}-applicants.png` });
  const app = await page.evaluate(() => document.querySelector('[data-app]').closest('.row-card').innerText.split('\n')[0]);
  await click('[data-app]');
  await page.waitForTimeout(300);
  console.log(label, 'hired', app, '->', JSON.stringify(await page.evaluate(() => __lemonade.state.stands.park)));
  await page.screenshot({ path: `${out}/staff-${label}-stands.png` });
  await click('[data-fire="park:0"]');
  console.log(label, 'after letting the plain helper go', JSON.stringify(await page.evaluate(() => __lemonade.state.stands.park)));
  await click('#btnOpen');
  await page.waitForTimeout(3000);
  await page.evaluate(() => document.querySelector('#modal').hidden && document.querySelector('#btnSkip').click());
  await page.waitForSelector('#btnNext');
  console.log(label, 'day: park cups', await page.evaluate(() => __lemonade.state.lastResult.perStand.park.cups), 'wages', await page.evaluate(() => __lemonade.state.lastResult.wages));
  await click('#btnNext');
  await page.reload(); await click('#tContinue');
  console.log(label, 'after reload crew', JSON.stringify(await page.evaluate(() => __lemonade.state.stands.park.crew)));
  await page.context().close();
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

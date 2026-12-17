// City events and named auto-helpers through the UI (muted, phone then desktop): node tools/city-ui.mjs [url] [outdir]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:5391/play/lemonade-stand/';
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--mute-audio'] });
const errors = [];
const text = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' | '), sel);
for (const [label, vp] of [['phone', { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }], ['desktop', { viewport: { width: 1280, height: 800 } }]]) {
  const page = await (await browser.newContext(vp)).newPage();
  page.on('pageerror', (e) => errors.push(label + ': ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ': ' + m.text()); });
  const click = (sel) => (label === 'phone' ? page.tap(sel) : page.click(sel));
  await page.goto(url);
  // seed 25: Summer Fair on days 11-13
  const load = async (day, extra = {}) => { await page.evaluate((s) => localStorage.setItem('lemonade-stand:save', JSON.stringify(s)), { mode: 'season', seed: 25, day, cash: 400, rep: 70, owned: { corner: true }, stands: { corner: { open: true, helpers: 0 } }, here: 'corner', ...extra }); await page.reload(); await click('#tContinue'); };
  await load(9);
  console.log(label, 'day 9 notice:', await text(page, '.tip.city'));
  await page.screenshot({ path: `${out}/city-${label}-notice.png` });
  // buying the park names its helper
  await click('[data-tab="stands"]');
  await click('[data-loc="park"]');
  console.log(label, 'park crew after buying:', JSON.stringify(await page.evaluate(() => __lemonade.state.stands.park.crew)), await text(page, '.toast'));
  await load(11);
  console.log(label, 'day 11 forecast:', await text(page, '.fc-event.city'));
  await page.screenshot({ path: `${out}/city-${label}-on.png` });
  await click('[data-tab="supplies"]'); await click('#stockBtn');
  await click('#btnOpen');
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.querySelector('#modal').hidden && document.querySelector('#btnSkip').click());
  await page.waitForSelector('#btnNext');
  console.log(label, 'results line:', await text(page, '.sheet > .sub:first-of-type'), 'cups', await page.evaluate(() => __lemonade.state.lastResult.cups));
  await page.screenshot({ path: `${out}/city-${label}-results.png` });
  await page.context().close();
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

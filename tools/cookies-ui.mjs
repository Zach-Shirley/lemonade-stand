// Cookies through the UI (muted, 375x812 touch, then desktop): node tools/cookies-ui.mjs [url] [outdir]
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
  // a v1.3-era save (no cookies field) with pink lemonade owned, on a cool day
  await page.evaluate(() => localStorage.setItem('lemonade-stand:save', JSON.stringify({ mode: 'season', seed: 21, day: 11, cash: 500, rep: 65, owned: { corner: true }, stands: { corner: { open: true, helpers: 0 } }, here: 'corner', drinks: { pink: { owned: true, on: true, lemons: 4, sugar: 5, berries: 4, ice: 4, price: 1.25 } } })));
  await page.reload();
  const click = (sel) => (label === 'phone' ? page.tap(sel) : page.click(sel));
  await click('#tContinue');
  await click('[data-tab="recipe"]');
  await click('[data-drink="cookies"]');
  await page.screenshot({ path: `${out}/cookies-${label}-locked.png` });
  await click('[data-buycookies]');
  await click('[data-step="cookies:price:1"]');
  await page.screenshot({ path: `${out}/cookies-${label}-panel.png` });
  console.log(label, 'cookie price', await page.evaluate(() => __lemonade.state.cookies.price));
  await click('[data-tab="supplies"]');
  await click('#stockBtn');
  console.log(label, 'stocked', await page.evaluate(() => __lemonade.state.inv));
  await click('#btnOpen');
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/cookies-${label}-day.png` });
  await page.evaluate(() => document.querySelector('#modal').hidden && document.querySelector('#btnSkip').click());
  await page.waitForSelector('#btnNext');
  await page.screenshot({ path: `${out}/cookies-${label}-results.png` });
  console.log(label, 'cookies', await page.evaluate(() => __lemonade.state.lastResult.cookies));
  await click('#btnNext');
  await page.reload(); await click('#tContinue');
  console.log(label, 'after reload', await page.evaluate(() => ({ cookies: __lemonade.state.cookies, jar: __lemonade.state.inv.cookies })));
  await page.context().close();
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

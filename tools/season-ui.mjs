// Plays a full season through the UI (muted, 375x812 touch): node tools/season-ui.mjs [url] [outdir]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:5391/play/lemonade-stand/';
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
// legacy save: partial fields only, as an older build might have written
await page.goto(url);
await page.evaluate(() => localStorage.setItem('lemonade-stand:save', JSON.stringify({ mode: 'season', seed: 77, day: 3, cash: 64.5, rep: 50, inv: { lemons: 10, sugar: 8 }, owned: { corner: true }, stands: { corner: { open: true, helpers: 0 } }, here: 'corner' })));
await page.reload();
await page.tap('#tContinue');
const legacy = await page.evaluate(() => ({ day: __lemonade.state.day, cash: __lemonade.state.cash, ice: __lemonade.state.inv.ice }));
console.log('legacy save loaded:', legacy);
// fresh season
page.on('dialog', (d) => d.accept());
await page.tap('#btnPause'); await page.tap('#mTitle');
await page.tap('#tPlay');
for (let d = 1; d <= 30; d++) {
  // buy the park when affordable, use stock up every day, set ice by temp
  await page.evaluate(() => {
    const s = __lemonade.state;
    if (!s.owned.park && s.cash > 260) document.querySelector('[data-tab="stands"]').click();
  });
  const buyPark = await page.$('[data-loc="park"]:not([disabled])');
  if (buyPark) await buyPark.tap();
  await page.tap('[data-tab="supplies"]');
  await page.tap('#stockBtn');
  await page.tap('#btnOpen');
  await page.waitForTimeout(d === 15 ? 4000 : 150);
  if (d === 15) await page.screenshot({ path: `${out}/season-day15.png` });
  await page.tap('#btnSkip');
  if (d === 15) await page.screenshot({ path: `${out}/season-results15.png` });
  await page.tap('#btnNext');
}
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/season-end.png` });
const end = await page.evaluate(() => ({ cash: __lemonade.state.cash, over: __lemonade.state.over, cups: __lemonade.state.stats.cups, ach: Object.keys(__lemonade.meta.ach), scores: __lemonade.meta.scores.season.length }));
console.log('season end:', end);
await page.tap('#eKeep');
const endless = await page.evaluate(() => ({ mode: __lemonade.state.mode, day: __lemonade.state.day }));
console.log('continued as endless:', endless);
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

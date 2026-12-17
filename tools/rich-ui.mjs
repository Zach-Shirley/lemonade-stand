// Screens for a late-game save (all stands, upgrades) + a v1-era pending result: node tools/rich-ui.mjs [url] [outdir]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:5391/play/lemonade-stand/';
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url);
// v1-era save with a pending result that has no per-stand prices
await page.evaluate(() => localStorage.setItem('lemonade-stand:save', JSON.stringify({ v: 1, mode: 'season', seed: 5, day: 6, cash: 120, rep: 60, inv: { lemons: 5, sugar: 5, ice: 0, cups: 10 }, recipe: { lemons: 5, sugar: 4, ice: 4, price: 1 }, owned: { corner: true }, stands: { corner: { open: true, helpers: 0 } }, here: 'corner', equip: {}, stats: {}, history: [{ day: 5, profit: 20, cups: 30, rep: 60, cash: 120 }], pendingResults: true,
  lastResult: { day: 5, weather: 'sunny', temp: 82, forecast: { weather: 'sunny', temp: 82 }, event: null, gameday: false, stands: ['corner'], perStand: { corner: { cups: 30, revenue: 30, people: 70 } }, cups: 30, revenue: 30, supplies: 8, rent: 0, wages: 0, profit: 22, people: 70, stoppers: 40, tally: { yum: 20, good: 8, ok: 2, sour: 0, sweet: 0, watery: 0, strong: 0, warm: 0, icy: 0, pricey: 10, soldout: 0, line: 0 }, rep: 60, repDelta: 2, melted: 10, spoiled: 1, avgSat: 80, price: 1, recipe: { lemons: 5, sugar: 4, ice: 4, price: 1 } } })));
await page.reload();
await page.tap('#tContinue');
await page.screenshot({ path: `${out}/v1-pending.png` });
await page.tap('#btnNext');
console.log('v1 pending result shown and dismissed; day', await page.evaluate(() => __lemonade.state.day));
// late game endless save
page.on('dialog', (d) => d.accept());
await page.evaluate(() => {
  const st = (o) => ({ open: true, helpers: 1, level: 0, price: null, ...o });
  localStorage.setItem('lemonade-stand:save', JSON.stringify({ v: 1, mode: 'endless', seed: 9, day: 44, cash: 25000, rep: 85, inv: { lemons: 0, sugar: 0, ice: 0, cups: 0 }, recipe: { lemons: 5, sugar: 4, ice: 4, price: 1.2 },
    owned: { corner: true, park: true, beach: true, stadium: true, mall: true, airport: true },
    stands: { corner: st({ helpers: 0, level: 2 }), park: st({ level: 1 }), beach: st({ level: 5, price: 1.6 }), stadium: st({}), mall: st({ helpers: 2 }), airport: st({ price: 2.4 }) },
    here: 'corner', rival: { name: 'Sunny Sips', key: 'beach', price: 1.1, rep: 80, hp: 3, days: 5 }, equip: { sign: 1, radio: 1, cooler: 1, umbrella: 1, juicer: 1, tap: 1, fridge: 1, neon: 1, icemaker: 1 }, stats: {}, history: [] }));
});
await page.reload();
await page.tap('#tContinue');
await page.screenshot({ path: `${out}/rich-morning.png` });
await page.tap('[data-tab="stands"]');
await page.screenshot({ path: `${out}/rich-stands.png` });
await page.tap('[data-tab="supplies"]');
await page.tap('#stockBtn');
await page.tap('#btnOpen');
for (const k of ['mall', 'airport', 'stadium', 'beach']) { await page.tap(`[data-view="${k}"]`); await page.waitForTimeout(2500); await page.screenshot({ path: `${out}/rich-day-${k}.png` }); }
await page.tap('#btnSkip');
await page.screenshot({ path: `${out}/rich-results.png` });
console.log(await page.evaluate(() => { const R = __lemonade.state.lastResult; return { cups: R.cups, profit: R.profit, stands: R.stands.length, rivalCups: R.rivalCups, rivalNews: R.rivalNews, soldOutAt: R.soldOutAt }; }));
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

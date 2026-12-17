// Headless smoke play: node tools/playtest.mjs [url] [outdir]. Audio is muted.
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:5391/play/lemonade-stand/';
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--mute-audio'] });
const errors = [];
async function run(name, viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: !!opts.touch, isMobile: !!opts.touch, deviceScaleFactor: opts.touch ? 2 : 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(name + ' console: ' + m.text()); });
  await page.goto(url);
  const tap = (sel) => (opts.touch ? page.tap(sel) : page.click(sel));
  await page.screenshot({ path: `${out}/${name}-title.png` });
  await tap('#tPlay');
  await page.screenshot({ path: `${out}/${name}-morning.png` });
  await tap('#btnOpen');           // auto stock + open
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/${name}-day.png` });
  await tap('#btnSkip');
  await page.screenshot({ path: `${out}/${name}-results.png` });
  await tap('#btnNext');
  for (const t of ['recipe', 'stands', 'shop']) { await tap(`[data-tab="${t}"]`); await page.screenshot({ path: `${out}/${name}-${t}.png`, fullPage: false }); }
  // play more days quickly
  for (let d = 0; d < 4; d++) { await tap('#btnOpen'); await page.waitForTimeout(300); await tap('#btnSkip'); await tap('#btnNext'); }
  const before = await page.evaluate(() => ({ day: __lemonade.state.day, cash: __lemonade.state.cash }));
  await page.reload();
  await tap('#tContinue');
  const after = await page.evaluate(() => ({ day: __lemonade.state.day, cash: __lemonade.state.cash }));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  console.log(name, 'before reload', before, 'after', after, 'h-overflow', overflow);
  await ctx.close();
}
await run('mobile', { width: 375, height: 812 }, { touch: true });
await run('desktop', { width: 1280, height: 800 });
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

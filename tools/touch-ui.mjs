// Touch audit (muted, 375x812): every tap is a real touch event (touchstart/touchend via CDP), never el.click().
// On each screen, every visible button is checked for size (>= 32px) and that a touch at its centre lands on it.
// node tools/touch-ui.mjs [url] [outdir]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:5391/play/lemonade-stand/';
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [], issues = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => { window.__touches = 0; addEventListener('touchstart', () => window.__touches++, true); });

async function tap(sel, nth = 0) {
  const loc = page.locator(sel).nth(nth);
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  if (!b) throw new Error('no box for ' + sel);
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const hit = await page.evaluate(([x, y, s, n]) => { const el = document.elementFromPoint(x, y); const t = document.querySelectorAll(s)[n]; return !!(el && t && (el === t || t.contains(el))); }, [x, y, sel, nth]);
  if (!hit) issues.push(`tap on ${sel} would land on another element`);
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(120);
}
async function audit(label) {
  const r = await page.evaluate(() => {
    const bad = [];
    const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[hidden]'); };
    for (const e of document.querySelectorAll('button, [role=button], input, select')) {
      if (!vis(e)) continue;
      const r = e.getBoundingClientRect();
      const name = (e.id ? '#' + e.id : '') + ' ' + (e.innerText || e.getAttribute('aria-label') || e.className).trim().slice(0, 24);
      if (r.height < 32 || r.width < 32) bad.push(`small ${Math.round(r.width)}x${Math.round(r.height)}: ${name}`);
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (cy < 0 || cy > innerHeight || cx < 0 || cx > innerWidth) continue; // off-screen, needs scroll
      const modal = document.querySelector('#modal');
      if (modal && !modal.hidden && !modal.contains(e)) continue; // behind an open sheet, by design
      const at = document.elementFromPoint(cx, cy);
      if (at && at.closest('.go-bar') && !e.closest('.go-bar')) continue; // scrolled under the fixed bar; reachable by scrolling
      if (at && at !== e && !e.contains(at)) bad.push(`covered by ${at.tagName}.${at.className || at.id}: ${name}`);
    }
    const ox = document.documentElement.scrollWidth - innerWidth;
    if (ox > 1) bad.push(`horizontal overflow ${ox}px`);
    return bad;
  });
  for (const b of r) issues.push(`[${label}] ${b}`);
  await page.screenshot({ path: `${out}/touch-${label}.png` });
}

await page.goto(url);
await page.evaluate(() => { localStorage.removeItem('lemonade-stand:save'); localStorage.removeItem('lemonade-stand:meta'); });
await page.reload();
await audit('title');
await tap('#tPlay');
await audit('morning');
const tabs = await page.$$eval('[data-tab]', (a) => a.map((e) => e.dataset.tab));
for (const t of tabs) { await tap(`[data-tab="${t}"]`); await audit('tab-' + t); }
// recipe stepper by touch
await tap('[data-tab="recipe"]');
const before = await page.evaluate(() => JSON.stringify(window.__lemonade.state.recipe));
await tap('[data-step]', 1);
const after = await page.evaluate(() => JSON.stringify(window.__lemonade.state.recipe));
if (before === after) issues.push('recipe + by touch did nothing');
await tap('[data-step]', 0);
// supplies, stock up, open
await tap('[data-tab="supplies"]');
await tap('#stockBtn');
const cash0 = await page.evaluate(() => window.__lemonade.state.cash);
await tap('#btnOpen');
await page.waitForSelector('[data-speed]');
await audit('playing');
await tap('[data-speed="4"]');
// pause and resume by touch during play
await tap('#btnPause');
await page.waitForTimeout(200);
await audit('paused');
const paused = await page.evaluate(() => !document.querySelector('#modal').hidden);
if (!paused) issues.push('pause by touch did not open the menu');
// close the pause menu: the first button in it
const resumeSel = await page.evaluate(() => { const b = [...document.querySelectorAll('#modal button')].find((x) => /resume|continue|back/i.test(x.innerText)); return b ? (b.id ? '#' + b.id : null) : null; });
if (resumeSel) await tap(resumeSel); else { const i = await page.evaluate(() => [...document.querySelectorAll('#modal button')].findIndex((x) => /resume|continue|back/i.test(x.innerText))); if (i >= 0) await tap('#modal button', i); else issues.push('no resume button in pause menu'); }
await tap('#btnSkip');
await page.waitForSelector('#btnNext', { timeout: 15000 });
await audit('results');
await tap('#btnNext');
await page.waitForSelector('#btnOpen');
// day 2: stands tab, hire sheet by touch
await tap('[data-tab="stands"]');
if (await page.$('[data-hire]')) { await tap('[data-hire]'); await audit('hiring'); const has = await page.$('[data-app]'); if (has) await tap('[data-app]'); else await tap('#modal button'); }
// mute by touch
const m0 = await page.getAttribute('#btnMute', 'aria-label');
await tap('#btnMute');
const m1 = await page.getAttribute('#btnMute', 'aria-label');
if (m0 === m1) issues.push('mute by touch did not toggle');
await tap('#btnMute');
// play three more days by touch only
for (let d = 0; d < 3; d++) {
  await tap('[data-tab="supplies"]'); await tap('#stockBtn'); await tap('#btnOpen');
  await page.waitForSelector('#btnSkip'); await tap('#btnSkip');
  await page.waitForSelector('#btnNext', { timeout: 15000 }); await tap('#btnNext');
  await page.waitForSelector('#btnOpen');
}
const st = await page.evaluate(() => ({ day: window.__lemonade.state.day, cash: window.__lemonade.state.cash, touches: window.__touches }));
console.log('after touch-only play:', JSON.stringify(st), 'cash day1 after stock', cash0);
await browser.close();
const uniq = [...new Set(issues)];
console.log(uniq.length ? 'ISSUES:\n' + uniq.join('\n') : 'no touch issues');
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

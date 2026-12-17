// v1.7 tester fixes through the UI (muted, phone): node tools/fixes-ui.mjs [url] [outdir]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:5391/play/lemonade-stand/';
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const txt = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' | '), sel);
await page.goto(url);
// storm on day 19 of seed 25; the park open with a helper
await page.evaluate(() => localStorage.setItem('lemonade-stand:save', JSON.stringify({ mode: 'season', seed: 25, day: 19, cash: 300, rep: 60, owned: { corner: true, park: true }, stands: { corner: { open: true, helpers: 0 }, park: { open: true, helpers: 1 } }, here: 'corner' })));
await page.reload(); await page.tap('#tContinue');
console.log('storm warning:', await txt('.warn-tip'));
await page.screenshot({ path: `${out}/fix-storm.png` });
await page.tap('[data-tab="stands"]');
await page.tap('[data-open="park"]');
console.log('after closing the park:', JSON.stringify(await txt('.warn-tip')), 'expect', await txt('#fcExpect'));
// supplies: the last row is reachable above the go-bar
await page.tap('[data-tab="supplies"]');
await page.evaluate(() => { for (const el of [document.scrollingElement, ...document.querySelectorAll('*')]) if (el.scrollHeight > el.clientHeight + 5 && getComputedStyle(el).overflowY !== 'visible') el.scrollTop = el.scrollHeight; window.scrollTo(0, 1e6); });
await page.waitForTimeout(200);
const gap = await page.evaluate(() => { const rows = document.querySelectorAll('#panel .row-card'); const last = rows[rows.length - 1].getBoundingClientRect(); const bar = document.querySelector('.go-bar').getBoundingClientRect(); return Math.round(bar.top - last.bottom); });
console.log('last supply row clears the go-bar by', gap, 'px');
await page.screenshot({ path: `${out}/fix-supplies-bottom.png` });
// toast + results sheet: toast must sit over the HUD, not the sheet
await page.tap('#stockBtn');
await page.tap('#btnOpen');
await page.evaluate(() => document.querySelector('#btnSkip').click());
await page.waitForSelector('#btnNext');
await page.evaluate(() => { window.__t = 1; });
const pos = await page.evaluate(() => { const t = document.querySelector('#toast'); t.hidden = false; t.textContent = 'test toast'; const r = t.getBoundingClientRect(); const h = document.querySelector('.sheet h2').getBoundingClientRect(); return { toastBottom: Math.round(r.bottom), titleTop: Math.round(h.top), over: t.classList.contains('over') }; });
console.log('toast vs sheet title', JSON.stringify(pos));
console.log('results text:', (await txt('.sheet .sub')).slice(0, 400));
await page.screenshot({ path: `${out}/fix-results.png` });
console.log('mute label before/after:', await page.getAttribute('#btnMute', 'aria-label'), await (async () => { await page.evaluate(() => document.querySelector('#modal').hidden = true); await page.tap('#btnMute'); return page.getAttribute('#btnMute', 'aria-label'); })());
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

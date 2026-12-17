// Sold-out visual + results line: node tools/soldout-ui.mjs [url] [outdir]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:5391/play/lemonade-stand/';
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url);
// two pitchers' worth on a hot day: sells out around midday
await page.evaluate(() => localStorage.setItem('lemonade-stand:save', JSON.stringify({ mode: 'season', seed: 3, day: 1, cash: 30, inv: { lemons: 10, sugar: 8, ice: 100, cups: 20 } })));
await page.reload();
await page.tap('#tContinue');
await page.tap('#btnOpen');
await page.tap('[data-speed="4"]');
await page.waitForFunction(() => document.querySelector('#dsLeft')?.textContent === '0', null, { timeout: 30000 });
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/soldout-day.png` });
await page.evaluate(() => document.querySelector('#modal').hidden && document.querySelector('#btnSkip').click());
await page.waitForSelector('#btnNext');
await page.screenshot({ path: `${out}/soldout-results.png` });
console.log('results line:', await page.evaluate(() => [...document.querySelectorAll('.sheet .sub')].map((e) => e.textContent).find((t) => t.includes('Sold out'))));
await page.tap('[data-speed="1"]').catch(() => {});
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

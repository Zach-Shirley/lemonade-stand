// Blur pause check (muted, quiet Chrome): node tools/blur-ui.mjs [url]
// A running day pauses when the window loses focus; the click that brings the player back presses nothing.
import os from 'node:os';
import { chromium } from 'playwright';
import { QUIET_ARGS, quiet } from '../../quiet-chrome.mjs';
const url = process.argv[2] || 'http://127.0.0.1:5391/play/lemonade-stand/';
os.setPriority(19);
const browser = await quiet(await chromium.launch({ channel: 'chrome', headless: true, args: QUIET_ARGS }));
const fails = [], errors = [];
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails.push(msg); };
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.evaluate(() => { localStorage.removeItem('lemonade-stand:save'); localStorage.removeItem('lemonade-stand:meta'); });
  await page.reload();
  const clock = () => page.textContent('#clock');
  const menuUp = () => page.evaluate(() => !document.querySelector('#modal').hidden && /Paused/.test(document.querySelector('#modal').innerText));
  const blur = () => page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const focus = () => page.evaluate(() => window.dispatchEvent(new Event('focus')));
  const clickAt = async (sel) => { const b = await page.locator(sel).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150); };

  // morning screen: blur does nothing
  await page.click('#tPlay');
  await blur(); await focus();
  ok(!(await menuUp()), 'blur on the morning screen opens no menu');
  await page.click('#stockBtn');
  await page.waitForTimeout(700); // let the focus guard expire

  // a running day pauses on blur and the clock stops
  await page.click('#btnOpen');
  await page.waitForSelector('#clock');
  await page.click('[data-speed="1"]');
  await page.waitForTimeout(800);
  await blur();
  ok(await menuUp(), 'blur during a running day opens the pause menu');
  const c1 = await clock(); await page.waitForTimeout(1200); const c2 = await clock();
  ok(c1 === c2, `clock stays put while paused (${c1} -> ${c2})`);

  // returning click, focus first then the press: lands on "Save and go to title", must do nothing
  const tb = await page.locator('#mTitle').boundingBox();
  const t0 = Date.now();
  await focus();
  await page.mouse.click(tb.x + tb.width / 2, tb.y + tb.height / 2);
  console.log('     (focus to click took', Date.now() - t0, 'ms)');
  await page.waitForTimeout(150);
  ok(await menuUp() && !!(await page.$('#clock')), 'returning click (focus first) on "Save and go to title" is swallowed');
  // returning click, press before focus arrives
  await page.waitForTimeout(700);
  await clickAt('#mResume'); // a normal click now resumes
  ok(!(await menuUp()), 'the next deliberate click (Resume) works');
  const c3 = await clock(); await page.waitForTimeout(1200); const c4 = await clock();
  ok(c3 !== c4, `clock runs again after Resume (${c3} -> ${c4})`);
  await blur();
  await clickAt('#mTitle'); // press arrives before the focus event
  await focus();
  ok(await menuUp() && !!(await page.$('#clock')), 'returning click (press before focus) is swallowed');
  await page.waitForTimeout(700);

  // blur while already paused changes nothing; Escape still resumes
  await blur(); await focus(); await page.waitForTimeout(700);
  ok(await menuUp(), 'blur while paused keeps the menu');
  await page.keyboard.press('Escape');
  ok(!(await menuUp()), 'Escape resumes');

  // keyboard return (alt-tab): the guard expires and later clicks work
  await blur(); await focus(); await page.waitForTimeout(700);
  await clickAt('#mResume');
  ok(!(await menuUp()), 'after an alt-tab return, the first click after 0.6 s works');

  // the day still finishes normally
  await page.click('#btnSkip');
  await page.waitForSelector('#btnNext', { timeout: 15000 });
  ok(true, 'day finished to the results sheet');

  // real focus change: a second tab in front (headless may not send blur; reported, not required)
  const other = await page.context().newPage();
  await page.click('#btnNext'); await page.waitForSelector('#btnOpen');
  await page.click('#stockBtn'); await page.click('#btnOpen'); await page.waitForSelector('#clock');
  await other.bringToFront(); await page.waitForTimeout(400);
  console.log('info real tab switch paused the day:', await menuUp());
  await other.close();
} finally {
  await browser.close();
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
console.log(fails.length ? `${fails.length} FAILED` : 'all checks passed');

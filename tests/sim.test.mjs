import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, runDay, migrate, dayInfo, stockFor, buyLocation, SEASON_DAYS, TARGETS } from '../src/sim.js';
import { naiveTurn, casualTurn, smartTurn, playSeason } from '../src/bots.js';
import { ACHIEVEMENTS } from '../src/achievements.js';

test('days are deterministic per seed', () => {
  assert.deepEqual(dayInfo(42, 7), dayInfo(42, 7));
  const a = playSeason(smartTurn, 5), b = playSeason(smartTurn, 5);
  assert.equal(a.cash, b.cash);
});

test('first two days are friendly', () => {
  for (let seed = 1; seed < 200; seed++) {
    assert.equal(dayInfo(seed, 1).actual.weather, 'sunny');
    assert.ok(['sunny', 'partly'].includes(dayInfo(seed, 2).actual.weather));
  }
});

test('a season ends after 30 days', () => {
  const s = playSeason(casualTurn, 3);
  assert.equal(s.over, true);
  assert.equal(s.history.length, SEASON_DAYS);
});

test('good play beats naive play by a wide margin (100 seeds)', () => {
  const med = (turn) => { const c = []; for (let i = 1; i <= 100; i++) c.push(playSeason(turn, i * 7331).cash); c.sort((x, y) => x - y); return c[50]; };
  const n = med(naiveTurn), c = med(casualTurn), sm = med(smartTurn);
  assert.ok(sm > n * 2.5, `smart ${sm} vs naive ${n}`);
  assert.ok(c > n, `casual ${c} vs naive ${n}`);
  assert.ok(n < TARGETS.bronze, 'naive play should not medal');
  assert.ok(sm >= TARGETS.bronze, 'smart play should reach bronze at the median');
});

test('selling out and bad recipes are reported as reasons', () => {
  const s = newGame('season', 11);
  s.recipe = { lemons: 9, sugar: 1, ice: 0, price: 0.5 };
  stockFor(s, 15);
  const { summary } = runDay(s);
  assert.ok(summary.tally.soldout > 0);
  assert.ok(summary.tally.sour > 0);
});

test('old and partial saves migrate', () => {
  const old = { mode: 'season', seed: 9, day: 4, cash: 55, inv: { lemons: 3 }, owned: { corner: true }, here: 'beach' };
  const m = migrate(old);
  assert.equal(m.day, 4); assert.equal(m.inv.sugar, 0); assert.equal(m.here, 'corner');
  assert.ok(m.stats && m.spent && m.recipe.price > 0);
  runDay(m); assert.equal(m.day, 5);
  assert.equal(migrate(null), null);
});

test('extra stands need a helper', () => {
  const s = newGame('season', 2); s.cash = 1000;
  assert.ok(buyLocation(s, 'park'));
  s.stands.park.open = true; s.stands.park.helpers = 0;
  stockFor(s, 50);
  assert.deepEqual(runDay(s).summary.stands, ['corner']);
});

test('at least 15 achievements with unique ids', () => {
  assert.ok(ACHIEVEMENTS.length >= 15);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
});

test('loans rescue a broke stand and are repaid from profit', async () => {
  const { takeLoan, worth, starterCost } = await import('../src/sim.js');
  const s = newGame('season', 4); s.cash = 1;
  assert.ok(s.cash < starterCost(s));
  takeLoan(s); assert.equal(s.debt, 40);
  stockFor(s, 30); runDay(s);
  assert.ok(s.debt < 40, 'some of the loan was repaid');
  assert.equal(worth(s), Math.round((s.cash - s.debt) * 100) / 100);
});

test('the smart bot never goes broke in endless (10 seeds, 120 days)', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const s = newGame('endless', seed * 101);
    for (let d = 0; d < 120; d++) { smartTurn(s); runDay(s); }
    assert.ok(s.cash > 0 && s.rep > 50, `seed ${seed}: cash ${s.cash} rep ${s.rep}`);
  }
});

test('rivals arrive, steal customers, and can be driven off', () => {
  let seen = 0, beaten = 0, stolen = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const s = newGame('endless', seed * 37);
    for (let d = 0; d < 80; d++) { smartTurn(s); const { summary } = runDay(s); stolen += summary.rivalCups; }
    seen += s.stats.rivalsSeen || 0; beaten += s.stats.rivalsBeaten;
  }
  assert.ok(seen >= 10, `rivals seen ${seen}`);
  assert.ok(stolen > 0);
  assert.ok(beaten / seen > 0.6, `smart play beats most rivals (${beaten}/${seen})`);
});

test('sold-out time is recorded', () => {
  const s = newGame('season', 11);
  s.inv = { lemons: 5, sugar: 4, ice: 40, cups: 10 }; // one pitcher
  const { summary } = runDay(s);
  assert.equal(summary.cups, 10);
  assert.ok(summary.soldOutAt > 0 && summary.soldOutAt < 1);
});

test('the drink menu pays and every drink sells', () => {
  const med = (opts) => { const c = []; for (let i = 1; i <= 60; i++) { const s = newGame('season', i * 7331); for (let d = 0; d < 30; d++) { smartTurn(s, opts); runDay(s); } c.push(s.cash); } return c.reduce((x, y) => x + y, 0) / c.length; }; // mean: steadier than a 60-seed median
  const plain = med({ drinks: false, cookies: false, traits: false }), full = med({ cookies: false, traits: false });
  assert.ok(full > plain * 1.05, `full menu ${full} vs lemonade only ${plain}`);
  const s = newGame('endless', 3); s.cash = 2000;
  for (let d = 0; d < 20; d++) { smartTurn(s); runDay(s); }
  const pd = s.lastResult.perDrink;
  assert.ok(pd.pink.cups > 0 && pd.tea.cups > 0 && pd.classic.cups > 0);
});

test('saves from before the menu get the new drinks, locked', () => {
  const m = migrate({ mode: 'season', seed: 2, day: 5, cash: 80, recipe: { lemons: 6, sugar: 4, ice: 3, price: 1.1 }, inv: { lemons: 4 } });
  assert.equal(m.drinks.pink.owned, false); assert.equal(m.inv.berries, 0);
  assert.equal(m.recipe.lemons, 6);
  stockFor(m, 20); runDay(m);
  assert.deepEqual(Object.keys(m.lastResult.perDrink), ['classic']);
});

test('cups ready counts shared lemons once', async () => {
  const { makeableInfo } = await import('../src/sim.js');
  const s = newGame('season', 1);
  s.drinks.pink.owned = s.drinks.pink.on = true;
  // 9 lemons: enough for one lemonade pitcher (5) OR one pink pitcher (4), and then 4 left for a pink one
  s.inv = { lemons: 9, sugar: 50, ice: 1000, cups: 1000, berries: 50, tea: 0 };
  const m = makeableInfo(s);
  assert.equal(m.cups, 20, 'one lemonade + one pink pitcher, not three');
  assert.equal(m.short, 'lemons');
  s.inv.cups = 7;
  assert.deepEqual(makeableInfo(s), { cups: 7, short: 'cups' });
});

test('cookies sell beside drinks, go stale, and old saves start without them', async () => {
  const sim = await import('../src/sim.js');
  const old = sim.migrate({ mode: 'season', seed: 4, day: 6, cash: 300, inv: { lemons: 10 } });
  assert.equal(old.cookies.owned, false); assert.equal(old.inv.cookies, 0);
  assert.ok(sim.buyCookies(old)); assert.equal(old.cash, 180);
  const s = sim.newGame('season', 11); s.day = 8; s.cash = 500; sim.buyCookies(s);
  sim.stockFor(s, 120); s.inv.cookies = 200;
  const { summary, events } = sim.runDay(s);
  assert.ok(summary.cookies.sold > 0, 'some cookies sold');
  assert.equal(events.filter((e) => e.cookie).length, summary.cookies.sold);
  assert.equal(s.inv.cookies, 200 - summary.cookies.sold - summary.cookies.stale);
  assert.ok(summary.cookies.stale > 0);
  assert.ok(sim.expectedCookies(s, 100) > 5);
});

test('hires with traits change speed, wages and sales; old helper counts still work', async () => {
  const sim = await import('../src/sim.js');
  const s = sim.newGame('season', 9); s.owned.park = true; s.stands.park = { open: true, helpers: 1, level: 0, price: null };
  assert.equal(sim.serveRate(s, 'park'), 16); assert.equal(sim.dailyCosts(s).wages, 15);
  const apps = sim.applicants(s, 'park'); assert.equal(apps.length, 3);
  assert.deepEqual(apps, sim.applicants(s, 'park'), 'applicants are stable within a day');
  assert.ok(sim.hire(s, 'park', { name: 'Kai', trait: 'speedy' }));
  assert.equal(s.stands.park.helpers, 2); assert.equal(sim.dailyCosts(s).wages, 15 + 21);
  assert.equal(sim.serveRate(s, 'park'), 5 + 11 + 18);
  assert.ok(sim.letGo(s, 'park', 0)); assert.equal(s.stands.park.crew[0].name, 'Kai'); assert.equal(sim.serveRate(s, 'park'), 23);
  const before = sim.estimateStand(s, 'park');
  s.stands.park.crew = [{ name: 'Nia', trait: 'charmer' }];
  assert.ok(sim.estimateStand(s, 'park') > before * 0.95);
  const m = sim.migrate({ stands: { park: { open: true, helpers: 2, crew: [{ name: 'X', trait: 'wizard' }, null] } }, owned: { park: true } });
  assert.deepEqual(m.stands.park.crew, [{ name: 'X', trait: 'steady' }]);
  assert.equal(sim.crewAt(m, 'park').length, 2);
});

test('city events run several days, come with notice, and move traffic or spending', async () => {
  const sim = await import('../src/sim.js');
  let found = 0, kinds = new Set();
  for (let seed = 1; seed <= 40; seed++) for (let d = 1; d <= 90; d++) {
    const c = sim.cityOn(seed, d);
    if (!c || c.start !== d) continue;
    found++; kinds.add(c.key);
    assert.ok(d >= 8, 'never in the first week');
    assert.equal(sim.cityAhead(seed, d - 2).key, c.key, 'announced ahead');
    for (let k = c.start; k <= c.end; k++) assert.equal(sim.dayInfo(seed, k).city.key, c.key);
    const s = sim.newGame('season', seed); s.day = d; s.owned.park = true; s.stands.park = { open: true, helpers: 1, level: 0, price: null };
    const t = sim.expectedTraffic(s, 'park', 'sunny', 80, sim.dayInfo(seed, d));
    const base = sim.expectedTraffic(s, 'park', 'sunny', 80, { ...sim.dayInfo(seed, d), city: null });
    if (c.key === 'fair') assert.ok(t > base * 1.25);
    if (c.key === 'roadworks' && c.spot === 'park') assert.ok(t < base * 0.6);
  }
  assert.ok(found > 60 && kinds.size === 4, `found ${found} events of ${kinds.size} kinds`);
});

test('price tips come from the forecast and never contradict themselves', async () => {
  const sim = await import('../src/sim.js');
  let raise = 0, lower = 0, fits = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const s = sim.newGame('season', seed);
    for (let d = 0; d < 20 && !s.over; d++) {
      if (d === 6) buyLocation(s, 'park');
      if (d === 9 && s.stands.park) s.stands.park.price = 1.6; // one stand with its own price
      if (seed % 3 === 0) s.recipe.price = [0.5, 0.9, 1.5][d % 3];
      const tip = sim.tipFor(s);
      assert.ok(!/nudging the price up|Lower the price|Match their price/.test(tip), tip);
      const a = sim.priceAdvice(s);
      if (a) {
        const said = tip.match(/(Raise|Lower) it on/);
        if (said) { assert.equal(said[1] === 'Raise', a.best > a.cur, tip); assert.ok(a.off); }
        if (/suits today's forecast/.test(tip)) assert.ok(!a.off, tip);
        said ? (said[1] === 'Raise' ? raise++ : lower++) : fits++;
        // taking the advice settles it: the same morning, the tip no longer asks for a change
        if (a.off) {
          const keep = a.where === 'recipe' ? s.recipe.price : s.stands[a.keys[0]].price;
          a.where === 'recipe' ? (s.recipe.price = a.best) : (s.stands[a.keys[0]].price = a.best);
          assert.ok(!sim.priceAdvice(s).off || sim.priceAdvice(s).keys.join() !== a.keys.join(), 'advice is stable once followed');
          a.where === 'recipe' ? (s.recipe.price = keep) : (s.stands[a.keys[0]].price = keep);
        }
      }
      stockFor(s, 150); runDay(s);
    }
  }
  assert.ok(raise > 5 && lower > 5 && fits > 5, `raise ${raise} lower ${lower} fits ${fits}`);
});

test('a finished season can be continued until its score is recorded', async () => {
  const sim = await import('../src/sim.js');
  const s = newGame('season', 9);
  assert.ok(!sim.canContinue(null)); assert.ok(sim.canContinue(s));
  s.day = SEASON_DAYS; stockFor(s, 20); runDay(s);
  assert.equal(s.over, true);
  const saved = migrate(JSON.parse(JSON.stringify(s)));
  assert.ok(sim.canContinue(saved), 'left on the last day: not scored yet');
  assert.ok(!sim.canContinue(migrate({ ...saved, scored: true })), 'already scored: nothing left to continue');
});

test('letting the last working helper go reopens your own stand', async () => {
  const sim = await import('../src/sim.js');
  const s = newGame('season', 9); s.cash = 5000; buyLocation(s, 'park');
  s.stands.corner.open = false; s.stands.park.open = true; s.stands.park.helpers = 1;
  assert.deepEqual(sim.openStands(s), ['park']);
  assert.ok(sim.letGo(s, 'park', 0));
  assert.deepEqual(sim.openStands(s), ['corner']);
});

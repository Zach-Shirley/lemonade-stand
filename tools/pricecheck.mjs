// What price does the simulation actually reward? node tools/pricecheck.mjs [seeds]
// 1) Season cash for the smart player when every price is scaled by k from its one-day best estimate.
// 2) Per spot and weather: the price that earned most in a real runDay vs the estimate's best price,
//    and what share of people who stopped said "Too pricey" at that best price.
import * as S from '../src/sim.js';
import { smartTurn } from '../src/bots.js';
const N = +process.argv[2] || 80;

console.log('1) smart player, prices scaled by k (season, ' + N + ' seeds)');
for (const k of (process.argv[3] === 'skip' ? [] : [0.75, 0.85, 0.95, 1, 1.05, 1.15, 1.3])) {
  const cash = [];
  for (let seed = 1; seed <= N; seed++) {
    const s = S.newGame('season', seed);
    for (let d = 0; d < S.SEASON_DAYS && !s.over; d++) {
      smartTurn(s);
      s.recipe.price = Math.round(s.recipe.price * k * 100) / 100;
      for (const key in s.stands) if (s.stands[key].price != null) s.stands[key].price = Math.round(s.stands[key].price * k * 100) / 100;
      S.runDay(s);
    }
    cash.push(s.cash);
  }
  cash.sort((a, b) => a - b);
  console.log(`  k ${k.toFixed(2)}: median $${cash[N >> 1].toFixed(0)}  mean $${(cash.reduce((a, b) => a + b, 0) / N).toFixed(0)}`);
}

console.log('2) one day, one stand: real best price vs estimated best (mean over seeds)');
const clone = (o) => JSON.parse(JSON.stringify(o));
for (const key of ['corner', 'park', 'beach', 'mall']) {
  for (const [label, want] of [['cool/rain', (i) => i.temp < 68 || i.weather === 'rain'], ['mild', (i) => i.temp >= 68 && i.temp < 82 && i.weather !== 'rain' && i.weather !== 'storm'], ['hot', (i) => i.temp >= 88 && i.weather !== 'rain' && i.weather !== 'storm']]) {
    const grid = []; for (let p = 0.5; p <= 3.0001; p += 0.1) grid.push(Math.round(p * 100) / 100);
    const prof = grid.map(() => 0), pricey = grid.map(() => 0), stop = grid.map(() => 0);
    let est = 0, n = 0;
    for (let seed = 1; seed <= 400 && n < 40; seed++) {
      const base = S.newGame('season', seed);
      let day = 0;
      for (let d = 3; d <= 28; d++) { const i = S.dayInfo(seed, d); if (want({ temp: i.forecast.temp, weather: i.forecast.weather }) && !i.event && !i.city) { day = d; break; } }
      if (!day) continue;
      base.day = day; base.rep = 55;
      base.owned = { [key]: true }; base.stands = { [key]: { open: true, helpers: 1 } }; base.here = key;
      if (base.rival) base.rival = null;
      const info = S.today(base);
      grid.forEach((p, gi) => {
        const s = clone(base); s.recipe.price = p; s.cash = 5000; S.stockFor(s, 400, info); const c0 = s.cash;
        // supplies bought are the same for every price; profit = revenue - cups sold * cost
        S.runDay(s);
        const R = s.lastResult;
        prof[gi] += R.revenue - R.cups * S.costPerCup(s, info.prices);
        const st = Object.values(R.tally).reduce((a, b) => a + b, 0);
        pricey[gi] += R.tally.pricey; stop[gi] += st;
        void c0;
      });
      // estimate's best
      let bp = 0, bv = -1; const s = clone(base);
      for (const p of grid) { s.recipe.price = p; const v = S.estimateStand(s, key, info) * (p - S.costPerCup(s, info.prices)); if (v > bv) { bv = v; bp = p; } }
      est += bp; n++;
    }
    if (!n) continue;
    const bi = prof.indexOf(Math.max(...prof));
    const near = grid.map((p, gi) => prof[gi] >= prof[bi] * 0.95 ? p : null).filter((x) => x != null);
    console.log(`  ${key.padEnd(7)} ${label.padEnd(9)} n=${n}: real best $${grid[bi].toFixed(2)} (within 5%: $${near[0].toFixed(2)}-$${near[near.length - 1].toFixed(2)}), estimate best $${(est / n).toFixed(2)}, "Too pricey" at real best ${Math.round((100 * pricey[bi]) / stop[bi])}% of stoppers`);
  }
}

// Do cookies pay? Smart player with and without them, and the cookie price that earns most.
import { smartTurn, playSeason } from '../src/bots.js';
import { worth } from '../src/sim.js';
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
function run(opts, mode, days, seeds) {
  const out = [], sold = [];
  for (let i = 0; i < seeds; i++) { const s = playSeason((st) => smartTurn(st, opts), 1000 + i, mode, days); out.push(worth(s)); sold.push(s.stats.cookies || 0); }
  return { med: Math.round(med(out)), avg: Math.round(avg(out)), cookies: Math.round(avg(sold)) };
}
for (const [label, mode, days, seeds] of [['season', 'season', 30, 120], ['endless100', 'endless', 100, 16]]) {
  console.log(label, 'no cookies', JSON.stringify(run({ cookies: false }, mode, days, seeds)));
  for (const m of (mode === 'season' ? [0.6, 0.7, 0.8, 0.9] : [0.7])) console.log(label, 'cookies x' + m, JSON.stringify(run({ cookieMult: m }, mode, days, seeds)));
}

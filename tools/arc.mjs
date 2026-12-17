// node tools/arc.mjs -> days for the smart bot to hit long-arc milestones in endless mode
import { smartTurn } from '../src/bots.js';
import { newGame, runDay, EQUIP_KEYS } from '../src/sim.js';
const ms = { mall: (s) => s.owned.mall, airport: (s) => s.owned.airport, cafe: (s) => Object.values(s.stands).some((x) => x.level >= 5), allCafe: (s) => Object.values(s.stands).filter((x) => x.level >= 5).length >= 6, park: (s) => s.owned.park, beach: (s) => s.owned.beach, stadium: (s) => s.owned.stadium, allEquip: (s) => EQUIP_KEYS.every((k) => s.equip[k]), cash10k: (s) => s.cash >= 1e4, cash100k: (s) => s.cash >= 1e5, cash1m: (s) => s.cash >= 1e6, cups600day: (s) => s.stats.bestCups >= 600, day2000: (s) => s.stats.bestDay >= 2000 };
const res = {}; Object.keys(ms).forEach((k) => (res[k] = []));
const N = +(process.argv[2] || 10), DAYS = +(process.argv[3] || 250);
for (let seed = 1; seed <= N; seed++) {
  const s = newGame('endless', seed * 101);
  const hit = {};
  for (let d = 1; d <= DAYS; d++) { smartTurn(s); runDay(s); for (const k in ms) if (!hit[k] && ms[k](s)) hit[k] = d; }
  for (const k in ms) res[k].push(hit[k] || Infinity);
}
for (const k in res) { const a = res[k].sort((x, y) => x - y); console.log(k.padEnd(10), 'median day', a[N >> 1], ' p90', a[Math.floor(N * 0.9)]); }

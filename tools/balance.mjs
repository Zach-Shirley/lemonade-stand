// node tools/balance.mjs [seeds]  -> compares bot strategies over full seasons
import { naiveTurn, casualTurn, smartTurn, playSeason } from '../src/bots.js';
import { TARGETS, medalFor, worth } from '../src/sim.js';

const N = +(process.argv[2] || 200);
const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
function run(name, turn) {
  const cash = [], reps = [], cups = [], medals = { gold: 0, silver: 0, bronze: 0, none: 0 }, locs = [];
  for (let i = 1; i <= N; i++) {
    const s = playSeason(turn, i * 7331);
    cash.push(worth(s)); reps.push(s.rep); cups.push(s.stats.cups);
    medals[medalFor(worth(s)) || 'none']++;
    locs.push(Object.keys(s.owned).length);
  }
  cash.sort((a, b) => a - b); reps.sort((a, b) => a - b);
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`${name.padEnd(7)} cash p10 ${pct(cash, .1).toFixed(0).padStart(6)}  median ${pct(cash, .5).toFixed(0).padStart(6)}  p90 ${pct(cash, .9).toFixed(0).padStart(6)} | rep med ${pct(reps, .5).toFixed(0)} | cups/season ${mean(cups).toFixed(0)} | stands ${mean(locs).toFixed(1)} | medals G${medals.gold} S${medals.silver} B${medals.bronze} -${medals.none}`);
  return pct(cash, .5);
}
console.log(`${N} seasons each. Targets: bronze ${TARGETS.bronze}, silver ${TARGETS.silver}, gold ${TARGETS.gold}`);
const a = run('naive', naiveTurn);
const b = run('casual', casualTurn);
const c = run('smart', smartTurn);
console.log(`smart/naive median ratio: ${(c / a).toFixed(1)}x, smart/casual ${(c / b).toFixed(1)}x`);
// endless arc
const e = playSeason(smartTurn, 99, 'endless', 120);
console.log('endless smart 120 days: cash', e.cash.toFixed(0), 'owned', Object.keys(e.owned).join(','), 'equip', Object.keys(e.equip).length);

// node tools/stall.mjs -> per-seed endless progress of the smart bot (debugging the long arc)
import { smartTurn } from '../src/bots.js';
import { newGame, runDay } from '../src/sim.js';
for (let seed = 1; seed <= 10; seed++) {
  const s = newGame('endless', seed * 101);
  const line = [];
  for (let d = 1; d <= 150; d++) {
    smartTurn(s); runDay(s);
    if (d % 25 === 0) line.push('d' + d + ':$' + Math.round(s.cash) + ' r' + Math.round(s.rep) + ' ' + Object.keys(s.owned).length + 'st ' + Object.keys(s.equip).length + 'eq lv' + Object.values(s.stands).map((x) => x.level).join(''));
  }
  console.log(seed, line.join(' | '));
}

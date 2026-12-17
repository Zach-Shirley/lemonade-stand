// node tools/menu.mjs -> does the drink menu pay? smart bot with and without new drinks
import { smartTurn, playSeason } from '../src/bots.js';
import { newGame, runDay, worth } from '../src/sim.js';
const noDrinks = (s) => smartTurn(s, { drinks: false });
for (const [name, turn] of [['lemonade only', noDrinks], ['full menu', smartTurn]]) {
  const season = [];
  for (let i = 1; i <= 80; i++) season.push(worth(playSeason(turn, i * 7331)));
  season.sort((a, b) => a - b);
  let endless = 0; const mixTot = {};
  for (let seed = 1; seed <= 10; seed++) {
    const s = newGame('endless', seed * 53);
    for (let d = 0; d < 100; d++) {
      turn(s); const { summary } = runDay(s);
      for (const k in summary.perDrink) mixTot[k] = (mixTot[k] || 0) + summary.perDrink[k].cups;
    }
    endless += s.cash;
  }
  const tot = Object.values(mixTot).reduce((a, b) => a + b, 0);
  const mix = Object.entries(mixTot).map(([k, v]) => `${k} ${Math.round(v / tot * 100)}%`).join(', ');
  console.log(name.padEnd(14), 'season median', Math.round(season[40]), '| endless 100d avg cash', Math.round(endless / 10), '| cups:', mix);
}

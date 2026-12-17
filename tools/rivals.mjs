// node tools/rivals.mjs -> does reacting to rivals beat them? (endless, 100 days, 20 seeds)
import { smartTurn, casualTurn } from '../src/bots.js';
import { newGame, runDay } from '../src/sim.js';
// smart but ignores rivals: prices as if the rival were not there
const blind = (s) => { const rv = s.rival; s.rival = null; smartTurn(s); s.rival = rv; };
// undercut the rival by 5 cents until it gives up
const fight = (s) => { smartTurn(s); const rv = s.rival; if (rv && s.stands[rv.key]) { s.stands[rv.key].price = Math.max(0.3, Math.round((rv.price - 0.05) * 100) / 100); s.stands[rv.key].open = true; if (rv.key !== s.here && !s.stands[rv.key].helpers) s.stands[rv.key].helpers = 1; } };
for (const [name, turn] of [['smart, undercuts', fight], ['casual (ignores)', casualTurn], ['smart, rival-blind', blind], ['smart, reacts', smartTurn]]) {
  let seen = 0, beaten = 0, cash = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = newGame('endless', seed * 37);
    for (let d = 0; d < 100; d++) { turn(s); runDay(s); }
    seen += s.stats.rivalsSeen || 0; beaten += s.stats.rivalsBeaten; cash += s.cash;
  }
  console.log(name.padEnd(20), 'rivals seen', seen, 'beaten', beaten, `(${Math.round(beaten / seen * 100)}%)`, 'avg cash', Math.round(cash / 20));
}

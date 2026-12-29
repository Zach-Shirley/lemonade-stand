// A newcomer who stocks up, follows the price and slow-day tips and buys from the "Save up for" cards: node tools/growth.mjs [seeds]
import * as S from '../src/sim.js';
import { growthCards, buyGrowth } from '../src/grow.js';
const N = +process.argv[2] || 150;
const PICK = {
  'no cards': () => null,
  'best payback': (c) => c.sort((a, b) => (a.cost / (a.gain || 0.1)) - (b.cost / (b.gain || 0.1)))[0],
  'cheapest': (c) => c.sort((a, b) => a.cost - b.cost)[0],
  'new spots first': (c) => c.find((x) => x.kind === 'loc') || c[0],
  'menu first': (c) => c.find((x) => x.kind === 'drink' || x.kind === 'cookies') || c[0],
  'any card, at random': (c, r) => c[Math.floor(r() * c.length)],
};
for (const [name, pick] of Object.entries(PICK)) {
  const cash = [], counts = [];
  let first = 0, loans = 0;
  for (let seed = 1; seed <= N; seed++) {
    const s = S.newGame('season', seed);
    let r = seed, bought = 0, want = null;
    const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let d = 0; d < S.SEASON_DAYS && !s.over; d++) {
      for (let k = 0; k < 4; k++) {
        const cards = growthCards(s);
        if (!want || !cards.some((c) => c.kind === want.kind && c.key === want.key)) want = cards.length ? pick(cards, rnd) : null;
        else if (want) want = cards.find((c) => c.kind === want.kind && c.key === want.key);
        if (!want || s.cash - want.cost < want.keep) break;
        if (buyGrowth(s, want.kind, want.key)) { bought++; if (bought === 1) first += s.day; }
        want = null;
      }
      const a = S.priceAdvice(s);
      if (a?.off) { if (a.where === 'recipe') s.recipe.price = a.best; else for (const k of a.keys) s.stands[k].price = a.best; }
      // the morning's "Slow day ahead" tip: close stands likely to lose money today, reopen the others
      const info = S.today(s);
      for (const k of S.LOCATION_KEYS) {
        if (!s.owned[k] || k === s.here) continue;
        const wages = S.crewAt(s, k).reduce((x, c) => x + S.TRAITS[c.trait].wage, 0);
        s.stands[k].open = S.estimateStand(s, k, info) * (S.priceAt(s, k) - S.costPerCup(s, info.prices)) >= S.LOCATIONS[k].rent + wages - 3;
      }
      // like the game: a loan when there is no money for supplies, rent kept back when stocking up, unpaid stands stay closed
      if (s.cash < 5) { S.takeLoan(s); loans++; }
      for (const k of [...S.LOCATION_KEYS].reverse()) if (k !== s.here && s.owned[k] && S.dailyCosts(s).total > s.cash * 0.6) s.stands[k].open = false;
      const rent = S.dailyCosts(s).total;
      s.cash -= rent;
      S.stockFor(s, Math.round(S.estimateCups(s) * 1.25));
      s.cash += rent;
      S.runDay(s);
    }
    cash.push(S.worth(s)); counts.push(bought);
  }
  cash.sort((a, b) => a - b);
  const share = (x) => Math.round((100 * cash.filter((c) => c >= x).length) / N) + '%';
  console.log(`${name.padEnd(20)} median $${cash[N >> 1].toFixed(0).padStart(5)}  worst tenth $${cash[Math.floor(N / 10)].toFixed(0)}  bronze ${share(S.TARGETS.bronze)} silver ${share(S.TARGETS.silver)} gold ${share(S.TARGETS.gold)}  bought ${(counts.reduce((a, b) => a + b, 0) / N).toFixed(1)}, first on day ${(first / N).toFixed(1)}, loans ${(loans / N).toFixed(2)}`);
}

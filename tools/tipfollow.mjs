// A newcomer who does whatever the morning tip says (the tester's path): node tools/tipfollow.mjs [srcDir] [seeds]
// Stock up every day (UI margin 1.25), nudge price by the tip, buy the next spot when told, hire a Steady
// helper when the tip says the line was too long.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const dir = path.resolve(process.argv[2] || 'src');
const N = +process.argv[3] || 200;
const S = await import(pathToFileURL(path.join(dir, 'sim.js')).href);
const res = [], hires = [], wages = [];
for (let seed = 1; seed <= N; seed++) {
  const s = S.newGame('season', seed);
  let h = 0;
  for (let d = 0; d < S.SEASON_DAYS && !s.over; d++) {
    const tip = S.tipFor(s);
    const busiest = () => {
      const ps = s.lastResult?.perStand || {};
      return Object.keys(s.stands).filter((k) => s.stands[k].open).sort((a, b) => (ps[b]?.cups || 0) - (ps[a]?.cups || 0))[0];
    };
    // old wording (v1.7.2 and before) and the forecast price advice (v1.8)
    if (/Lower the price/.test(tip)) s.recipe.price = Math.max(0.5, Math.round((s.recipe.price - 0.1) * 100) / 100);
    else if (/nudging the price up/.test(tip)) s.recipe.price = Math.round((s.recipe.price + 0.05) * 100) / 100;
    const m = tip.match(/about \$(\d+\.\d\d) earns the most at (?:the (.+?)|your stands);/);
    if (m) {
      const k = m[2] && S.LOCATION_KEYS.find((x) => S.LOCATIONS[x].name === m[2]);
      if (k && s.stands[k].price != null) s.stands[k].price = +m[1]; else s.recipe.price = +m[1];
    }
    if (/You have enough for the/.test(tip)) {
      const next = S.LOCATION_KEYS.find((k) => !s.owned[k]);
      if (next) S.buyLocation(s, next);
    }
    if (/line was too long/.test(tip)) {
      const k = busiest();
      if (k && s.stands[k].helpers < S.MAX_HELPERS) {
        const a = S.applicants(s, k).find((x) => x.trait === 'steady') || S.applicants(s, k)[0];
        if (S.hire(s, k, a)) h++;
      }
    }
    S.stockFor(s, Math.round(S.estimateCups(s) * 1.25));
    S.runDay(s);
  }
  res.push(s.cash); hires.push(h);
  wages.push(Object.values(s.stands).reduce((a, st) => a + (st.helpers || 0), 0));
}
res.sort((a, b) => a - b);
const med = res[N >> 1], mean = res.reduce((a, b) => a + b, 0) / N;
const T = S.TARGETS;
const share = (x) => Math.round((100 * res.filter((c) => c >= x).length) / N);
console.log(`${dir}: median $${med.toFixed(0)} mean $${mean.toFixed(0)} | bronze+ ${share(T.bronze)}% silver+ ${share(T.silver)}% | hires/season ${(hires.reduce((a, b) => a + b, 0) / N).toFixed(1)} helpers at end ${(wages.reduce((a, b) => a + b, 0) / N).toFixed(1)}`);

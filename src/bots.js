// Simulated players used by tools/balance.mjs and the tests.
import {
  buyDrink, buyCookies, applicants, TRAITS, cookiesOn, serveRate, HOURS, estimateStand, buyUpgrade, takeLoan, starterCost, upgradeCost, MAX_LEVEL, newGame, runDay, today, shownForecast, estimateCups, stockFor, buyLocation, buyEquip,
  LOCATIONS, LOCATION_KEYS, EQUIPMENT, costPerCup, heatOf, SEASON_DAYS, expectedTraffic, WEATHER, dailyCosts, HELPER_WAGE,
} from './sim.js';

// Naive: one sensible-looking recipe forever, $1 a cup, stocks for a fixed 40 cups, never grows.
export function naiveTurn(s) {
  s.recipe = { lemons: 4, sugar: 4, ice: 3, price: 1.0 };
  stockFor(s, 40);
}

// Middle: uses "Stock up" and the default recipe, fixes ice by temperature, never expands.
export function casualTurn(s) {
  const f = shownForecast(s);
  s.recipe = { lemons: 5, sugar: 4, ice: Math.round(f.temp / 20), price: 1.0 };
  stockFor(s, Math.round(estimateCups(s) * 1.1));
}

function bestPrice(s, info, key) {
  const cost = costPerCup(s, info.prices);
  const st = s.stands[key];
  let best = 1, bestV = -1;
  for (let p = 0.5; p <= 6.0001; p += 0.05) {
    st.price = Math.round(p * 100) / 100;
    const v = estimateStand(s, key, info) * (st.price - cost);
    if (v > bestV) { bestV = v; best = st.price; }
  }
  st.price = best;
  return best;
}

// Smart: tunes recipe to the forecast, prices for profit, grows stands, staff and equipment.
export function smartTurn(s, opts = {}) {
  const info = today(s);
  const f = shownForecast(s, info);
  s.recipe.lemons = 5; s.recipe.sugar = 4; s.recipe.ice = Math.max(0, Math.round(f.temp / 20));
  const daysLeft = s.mode === 'season' ? SEASON_DAYS - s.day + 1 : 999;

  // growth purchases, keeping a buffer for supplies
  const buffer = 60 + s.day * 2;
  if (daysLeft > 6) {
    const eqOrder = ['sign', 'radio', 'cooler', 'umbrella', 'juicer', 'tap', 'fridge'];
    const plan = [['equip', 'sign'], ['equip', 'radio'], ['loc', 'park'], ['equip', 'cooler'], ['equip', 'umbrella'], ['equip', 'juicer'], ['loc', 'beach'], ['equip', 'tap'], ['equip', 'fridge'], ['loc', 'stadium'], ['equip', 'neon'], ['equip', 'icemaker'], ['loc', 'mall'], ['loc', 'airport']];
    if (opts.drinks !== false) {
      if (s.day >= 4 && s.cash - 150 > buffer) buyDrink(s, 'pink');
      if (s.owned.park && s.cash - 300 > buffer) buyDrink(s, 'tea');
    }
    if (opts.cookies !== false && s.day >= 5 && s.cash - 120 > buffer) buyCookies(s);
    for (const [kind, key] of plan) {
      const owned = kind === 'loc' ? s.owned[key] : s.equip[key];
      if (owned) continue;
      const cost = kind === 'loc' ? LOCATIONS[key].cost : EQUIPMENT[key].cost;
      if (kind === 'equip' && (key === 'neon' || key === 'icemaker') && daysLeft < 12) break;
      if (s.cash - cost < buffer) break;
      kind === 'loc' ? buyLocation(s, key) : buyEquip(s, key);
    }
    void eqOrder;
    // then stand upgrades, cheapest first, while they pay back in time
    if (opts.upgrades !== false) for (let guard = 0; guard < 6; guard++) {
      const opts2 = LOCATION_KEYS.filter((k) => s.owned[k] && (s.stands[k].level || 0) < MAX_LEVEL).map((k) => [k, upgradeCost(k, s.stands[k].level || 0)]).sort((a, b) => a[1] - b[1]);
      if (!opts2.length || s.cash - opts2[0][1] < buffer * 2 || opts2[0][1] > daysLeft * 60) break;
      buyUpgrade(s, opts2[0][0]);
    }
  }

  // choose where to stand and which stands to open with helpers
  const w = f.weather, t = f.temp;
  const val = (k) => expectedTraffic(s, k, w, t, info) * LOCATIONS[k].wealth - LOCATIONS[k].rent - HELPER_WAGE;
  const owned = LOCATION_KEYS.filter((k) => s.owned[k]);
  owned.sort((a, b) => val(b) - val(a));
  s.here = owned[0];
  for (const k of owned) {
    const st = s.stands[k];
    const v = val(k);
    st.open = k === s.here || v > 25;
    st.helpers = k === s.here ? 0 : st.open ? 1 : 0;
    // add a helper where demand beats one server's rate
    if (st.open && expectedTraffic(s, k, w, t, info) > (k === s.here ? 150 : 200) && v > 60) st.helpers++;
  }
  if (opts.traits !== false) for (const k of owned) staffStand(s, k, info);
  for (const k of owned) bestPrice(s, info, k);
  s.recipe.price = s.stands[s.here].price;
  // other drinks: ideal recipes, priced relative to lemonade by what customers will pay for them
  s.drinks.pink.ice = s.drinks.tea.ice = s.recipe.ice;
  s.drinks.pink.price = Math.round(s.recipe.price * 1.25 * 20) / 20;
  s.drinks.tea.price = Math.round(s.recipe.price * 0.95 * 20) / 20;
  s.cookies.price = Math.round(s.recipe.price * (opts.cookieMult || 0.7) * 20) / 20;
  // stay solvent: close the weakest extra stands until supplies, rent and wages fit in the cash we have
  const cpc = costPerCup(s, info.prices);
  for (let guard = 0; guard < 6; guard++) {
    const need = estimateCups(s, info) * 1.15 * cpc + dailyCosts(s).total;
    if (s.cash >= need) break;
    const extras = owned.filter((k) => k !== s.here && s.stands[k].open).sort((a, b) => val(a) - val(b));
    if (!extras.length) break;
    s.stands[extras[0]].open = false; s.stands[extras[0]].helpers = 0;
  }
  if (s.cash < starterCost(s, info) + 1) takeLoan(s);
  stockFor(s, Math.round(estimateCups(s, info) * 1.15));
}

// Hire by need: speed where the line is the limit, cheap rookies for small seasonal stands, otherwise charm or upselling.
// Keeps a standing crew per stand (best-suited first) and only uses as many as today needs.
function traitScore(s, k, info, trait) {
  const st = s.stands[k];
  const T = TRAITS[trait];
  const demand = estimateStand(s, k, info);
  const cap = serveRate(s, k) * HOURS * 0.8;
  const busy = demand > cap * 0.85;
  const rev = demand * (s.stands[k].price || s.recipe.price);
  let v = -T.wage;
  v += busy ? (T.speed - 11) * HOURS * 0.6 * (st.price || s.recipe.price) : 0;
  v += (T.stop ? (T.stop - 1) * rev * (busy ? 0.2 : 1) : 0);
  v += (T.wtp ? (T.wtp - 1) * rev : 0) + (T.cookie && cookiesOn(s) ? demand * 0.05 * (T.cookie - 1) * s.cookies.price : 0);
  if (!busy && T.speed < 11) v += 2; // a slow pair of hands costs nothing at a quiet stand
  return v;
}
function staffStand(s, k, info) {
  const st = s.stands[k], n = st.helpers;
  const crew = Array.isArray(st.crew) ? st.crew : [];
  const score = (c) => traitScore(s, k, info, c.trait);
  while (crew.length < n) {
    const best = applicants(s, k).sort((a, b) => traitScore(s, k, info, b.trait) - traitScore(s, k, info, a.trait))[0];
    crew.push({ name: best.name, trait: best.trait });
  }
  // swap the weakest member for a clearly better applicant now and then
  if (crew.length) {
    const best = applicants(s, k).sort((a, b) => traitScore(s, k, info, b.trait) - traitScore(s, k, info, a.trait))[0];
    crew.sort((a, b) => score(b) - score(a));
    if (score(best) > score(crew[crew.length - 1]) + 8) crew[crew.length - 1] = { name: best.name, trait: best.trait };
  }
  crew.sort((a, b) => score(b) - score(a));
  st.crew = crew;
}

export function playSeason(turn, seed, mode = 'season', days = SEASON_DAYS) {
  const s = newGame(mode, seed);
  for (let d = 0; d < days && !s.over; d++) { turn(s); runDay(s); }
  return s;
}

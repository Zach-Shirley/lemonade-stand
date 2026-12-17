// Simulated players used by tools/balance.mjs and the tests.
import {
  newGame, runDay, today, shownForecast, estimateCups, stockFor, buyLocation, buyEquip,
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

function bestPrice(s, info) {
  const f = shownForecast(s, info);
  const cost = costPerCup(s, info.prices);
  let best = 1, bestV = -1;
  for (let p = 0.5; p <= 4.0001; p += 0.05) {
    s.recipe.price = Math.round(p * 100) / 100;
    const v = estimateCups(s, info) * (s.recipe.price - cost);
    if (v > bestV) { bestV = v; best = s.recipe.price; }
  }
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
    const plan = [['equip', 'sign'], ['equip', 'radio'], ['loc', 'park'], ['equip', 'cooler'], ['equip', 'umbrella'], ['equip', 'juicer'], ['loc', 'beach'], ['equip', 'tap'], ['equip', 'fridge'], ['loc', 'stadium'], ['equip', 'neon'], ['equip', 'icemaker']];
    for (const [kind, key] of plan) {
      const owned = kind === 'loc' ? s.owned[key] : s.equip[key];
      if (owned) continue;
      const cost = kind === 'loc' ? LOCATIONS[key].cost : EQUIPMENT[key].cost;
      if (kind === 'equip' && (key === 'neon' || key === 'icemaker') && daysLeft < 12) break;
      if (s.cash - cost < buffer) break;
      kind === 'loc' ? buyLocation(s, key) : buyEquip(s, key);
    }
    void eqOrder;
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
  s.recipe.price = bestPrice(s, info);
  stockFor(s, Math.round(estimateCups(s, info) * 1.15));
}

export function playSeason(turn, seed, mode = 'season', days = SEASON_DAYS) {
  const s = newGame(mode, seed);
  for (let d = 0; d < days && !s.over; d++) { turn(s); runDay(s); }
  return s;
}

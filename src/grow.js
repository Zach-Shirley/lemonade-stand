// The three "Save up for" cards on the morning screen: a new spot, something for the menu (or a better stand)
// and a piece of equipment, each with what it would add on an ordinary day.
import {
  LOCATIONS, LOCATION_KEYS, EQUIPMENT, EQUIP_KEYS, DRINKS, COOKIE, SUPPLIES, SUPPLY_KEYS, STAND_LEVELS, MAX_LEVEL, SEASON_DAYS,
  drinkOwned, buyDrink, buyCookies, buyLocation, buyEquip, buyUpgrade, upgradeCost, crewAt, openStands, estimateStandMix, TRAITS, growth, drinkPriceAt, drinkCost,
  expectedCookies, dailyCosts, today, estimateCups, costPerCup,
} from './sim.js';

const BASE = Object.fromEntries(SUPPLY_KEYS.map((k) => [k, SUPPLIES[k].base]));
// ordinary days: two warm, one cool, one very hot, no events; the stadium has a game on one of the four
const DAYS = [['sunny', 82, true], ['cloudy', 76, false], ['cloudy', 68, false], ['sunny', 90, false]];

/** What one stand clears on an ordinary day, after supplies, rent and wages. On a day it would lose money it stays closed. */
function ordinaryStand(s, k) {
  const fixed = LOCATIONS[k].rent * growth(s) + crewAt(s, k).reduce((a, c) => a + (TRAITS[c.trait] || TRAITS.steady).wage, 0);
  let sum = 0;
  for (const [weather, temp, gameday] of DAYS) {
    const day = { weather, temp };
    const info = { ...today(s), prices: BASE, forecast: day, actual: day, event: null, city: null, gameday };
    const e = estimateStandMix(s, k, info);
    let v = -fixed;
    for (const d in e.mix) v += e.mix[d] * (drinkPriceAt(s, k, d) - drinkCost(s, BASE, d));
    if (s.cookies?.owned) v += expectedCookies(s, e.total, info) * (s.cookies.price - BASE.cookies);
    sum += Math.max(0, v);
  }
  return sum / DAYS.length;
}

/** What the whole business clears on an ordinary day. */
export function ordinaryDay(state) {
  const s = { ...state, rival: null };
  return openStands(s).reduce((a, k) => a + ordinaryStand(s, k), 0);
}

/** The price that earns most at a spot on ordinary days. */
function goodPrice(state, key) {
  const st = { ...state.stands[key] }, s = { ...state, rival: null, stands: { ...state.stands, [key]: st } };
  let best = null, bestV = 0;
  for (let c = 50; c <= 400; c += 10) { st.price = c / 100; const v = ordinaryStand(s, key); if (v > bestV) { bestV = v; best = st.price; } }
  return best;
}

/** Buy a card's item. A new spot opens straight away, with someone to run it and a price that suits it. */
export function buyGrowth(state, kind, key) {
  if (kind === 'loc') {
    if (!buyLocation(state, key)) return false;
    const st = state.stands[key];
    st.open = true; st.helpers = 1; st.crew = crewAt(state, key);
    st.price = goodPrice(state, key);
    return true;
  }
  if (kind === 'drink') return buyDrink(state, key);
  if (kind === 'cookies') return buyCookies(state);
  if (kind === 'up') return buyUpgrade(state, key);
  return buyEquip(state, key);
}

const WORDS = { radio: 'Exact forecasts', cooler: 'Ice lasts', fridge: 'Lemons stay fresh', icemaker: 'Free ice daily', tap: 'Shorter lines' };

// A dearer drink loses customers to rivals and rain that a calm day doesn't show: over 30 real runs it kept about 40%.
const DRINK_KEEPS = 0.4;

function card(state, base, kind, key, name, icon, cost, words) {
  const s = structuredClone(state);
  s.cash = cost;
  buyGrowth(s, kind, key);
  const gain = Math.round((ordinaryDay(s) - base) * (kind === 'drink' ? DRINK_KEEPS : 1));
  return { kind, key, name, icon, cost, gain, words, keep: keepBack(s) };
}

/** Up to three things worth saving for, one of each kind. In a season, only what can pay for itself in time. */
export function growthCards(state) {
  const base = ordinaryDay(state);
  const left = state.mode === 'season' ? SEASON_DAYS - state.day + 1 : Infinity;
  const pays = (c) => c.gain >= 1 && c.gain * left > c.cost;
  const best = (list) => list.filter(pays).sort((a, b) => a.cost / a.gain - b.cost / b.gain)[0];

  const next = LOCATION_KEYS.find((k) => !state.owned[k]);
  const spot = next && card(state, base, 'loc', next, LOCATIONS[next].name, LOCATIONS[next].icon, LOCATIONS[next].cost, 'A new spot, with a helper');
  const menu = ['pink', 'tea'].filter((d) => !drinkOwned(state, d)).map((d) => card(state, base, 'drink', d, DRINKS[d].name, DRINKS[d].icon, DRINKS[d].cost, 'New on the menu'));
  if (!state.cookies?.owned) menu.push(card(state, base, 'cookies', 'cookies', 'Cookies', '🍪', COOKIE.cost, 'Sold with drinks'));
  const ups = LOCATION_KEYS.filter((k) => state.owned[k] && (state.stands[k].level || 0) < MAX_LEVEL)
    .map((k) => card(state, base, 'up', k, STAND_LEVELS[(state.stands[k].level || 0) + 1], '🏗️', upgradeCost(k, state.stands[k].level || 0), `Better stand, ${LOCATIONS[k].name}`));
  const kit = EQUIP_KEYS.filter((k) => !state.equip[k]).map((k) => card(state, base, 'equip', k, EQUIPMENT[k].name, EQUIPMENT[k].icon, EQUIPMENT[k].cost, WORDS[k] || 'More customers'));
  const handy = kit.filter((c) => WORDS[c.key] && left > 8).sort((a, b) => a.cost - b.cost)[0];
  return [spot && pays(spot) ? spot : null, best(menu) || best(ups), best(kit) || handy].filter(Boolean);
}

/** Cash to keep in hand for supplies, rent and wages: enough for today, and for a warm day if today is a quiet one. */
export function keepBack(state) {
  const now = today(state), day = { weather: 'sunny', temp: 82 };
  const warm = { ...now, prices: BASE, forecast: day, actual: day, event: null, city: null, gameday: false };
  const supplies = (info) => estimateCups(state, info) * 1.25 * costPerCup(state, info.prices);
  return Math.max(supplies(now), supplies(warm)) + dailyCosts(state).total;
}

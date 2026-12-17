// Lemonade Stand: pure, deterministic simulation. No DOM. Shared by the game and the balance tools.

export const SAVE_VERSION = 1;
export const SEASON_DAYS = 30;
export const START_CASH = 30;
export const OPEN_HOUR = 9;
export const CLOSE_HOUR = 18;
export const HOURS = CLOSE_HOUR - OPEN_HOUR;

// ---------- randomness ----------
export function hash(a, b, c) {
  let h = 2166136261 ^ (a | 0);
  h = Math.imul(h ^ (b | 0), 16777619);
  h = Math.imul(h ^ (c | 0), 16777619);
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
export function mulberry(seed) {
  let s = seed | 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const round2 = (v) => Math.round(v * 100) / 100;

// ---------- content ----------
export const SUPPLIES = {
  lemons: { name: 'Lemons', unit: 'lemon', icon: '🍋', base: 0.16, packs: [12, 36, 90], disc: [1, 0.93, 0.85] },
  sugar:  { name: 'Sugar',  unit: 'scoop', icon: '🧂', base: 0.07, packs: [20, 60, 150], disc: [1, 0.93, 0.85] },
  ice:    { name: 'Ice',    unit: 'cube',  icon: '🧊', base: 0.009, packs: [100, 300, 800], disc: [1, 0.92, 0.84] },
  cups:   { name: 'Cups',   unit: 'cup',   icon: '🥤', base: 0.045, packs: [25, 75, 200], disc: [1, 0.93, 0.85] },
};
export const SUPPLY_KEYS = ['lemons', 'sugar', 'ice', 'cups'];

export const LOCATIONS = {
  corner:  { name: 'Street Corner', icon: '🏠', cost: 0,    rent: 0,  base: 80,  wealth: 1.0,  heatSens: 1.0, desc: 'Your front sidewalk. Free, steady, small.' },
  park:    { name: 'City Park',     icon: '🌳', cost: 180,  rent: 8,  base: 115, wealth: 1.05, heatSens: 1.0, desc: 'Joggers and families. Marathons pack it.' },
  beach:   { name: 'Boardwalk',     icon: '🏖️', cost: 550,  rent: 22, base: 165, wealth: 1.2,  heatSens: 1.6, desc: 'Huge on hot days, dead in the rain.' },
  stadium: { name: 'Stadium Gate',  icon: '🏟️', cost: 1500, rent: 55, base: 90,  wealth: 1.55, heatSens: 0.8, desc: 'Quiet most days. On game days, a flood of big spenders.' },
  mall:    { name: 'Mall Food Court', icon: '🛍️', cost: 4000, rent: 90, base: 190, wealth: 1.25, heatSens: 0.3, indoor: true, desc: 'Indoors: rain and storms send shoppers in, not away.' },
  airport: { name: 'Airport Terminal', icon: '✈️', cost: 12000, rent: 240, base: 250, wealth: 2.0, heatSens: 0.2, indoor: true, desc: 'Indoors. Tired travelers pay double.' },
};
export const LOCATION_KEYS = ['corner', 'park', 'beach', 'stadium', 'mall', 'airport'];

// Stand upgrades: each level brings more passersby and faster service at that spot.
export const STAND_LEVELS = ['Folding table', 'Wooden booth', 'Rolling cart', 'Kiosk', 'Little shop', 'Lemonade café'];
export const MAX_LEVEL = STAND_LEVELS.length - 1;
export function upgradeCost(key, level) { return Math.round(Math.max(100, LOCATIONS[key].cost) * 0.6 * Math.pow(2.1, level)); }
export function buyUpgrade(state, key) {
  const st = state.stands[key];
  if (!state.owned[key] || !st || (st.level || 0) >= MAX_LEVEL) return false;
  const c = upgradeCost(key, st.level || 0);
  if (state.cash < c) return false;
  state.cash = round2(state.cash - c); st.level = (st.level || 0) + 1; state.spent.invest += c;
  return true;
}
export const priceAt = (state, key) => (state.stands[key] && state.stands[key].price != null ? state.stands[key].price : state.recipe.price);
// what the weather means at a spot (indoor spots shrug off rain and gain shoppers)
function wx(key, weather) {
  if (!LOCATIONS[key].indoor) return WEATHER[weather];
  return { traffic: { sunny: 0.9, partly: 0.95, cloudy: 1.0, rain: 1.15, storm: 1.2 }[weather], stop: 1 };
}
const heatAt = (key, heat) => (LOCATIONS[key].indoor ? Math.max(heat, 0.6) : heat);

export const EQUIPMENT = {
  sign:     { name: 'Chalk Sign',     icon: '🪧', cost: 35,   desc: '+12% passersby at every stand.' },
  radio:    { name: 'Weather Radio',  icon: '📻', cost: 50,   desc: 'Forecasts become exact.' },
  cooler:   { name: 'Cooler',         icon: '🧰', cost: 70,   desc: 'Keeps 60% of your ice overnight.' },
  umbrella: { name: 'Shade Umbrella', icon: '⛱️', cost: 90,   desc: 'More people stop on sunny and hot days.' },
  juicer:   { name: 'Juicer',         icon: '🍹', cost: 160,  desc: 'Each pitcher makes 13 cups instead of 10.' },
  tap:      { name: 'Second Tap',     icon: '🚰', cost: 220,  desc: 'Serve 60% faster at every stand.' },
  fridge:   { name: 'Fridge',         icon: '❄️', cost: 260,  desc: 'Lemons stop spoiling overnight.' },
  neon:     { name: 'Neon Sign',      icon: '💡', cost: 600,  desc: '+20% more passersby (stacks with chalk).' },
  icemaker: { name: 'Ice Machine',    icon: '🏭', cost: 950,  desc: 'Makes 400 free ice cubes every morning.' },
};
export const EQUIP_KEYS = Object.keys(EQUIPMENT);
export const HELPER_WAGE = 15;

export const WEATHER = {
  sunny:  { name: 'Sunny',         icon: '☀️', traffic: 1.0,  stop: 1.0 },
  partly: { name: 'Partly cloudy', icon: '⛅', traffic: 0.9,  stop: 0.95 },
  cloudy: { name: 'Cloudy',        icon: '☁️', traffic: 0.75, stop: 0.85 },
  rain:   { name: 'Rain',          icon: '🌧️', traffic: 0.45, stop: 0.7 },
  storm:  { name: 'Thunderstorm',  icon: '⛈️', traffic: 0.22, stop: 0.6 },
};
const WEATHER_ORDER = ['sunny', 'partly', 'cloudy', 'rain', 'storm'];

export const EVENTS = {
  heatwave:   { name: 'Heatwave',          icon: '🔥', desc: 'Scorching all day. Everyone is thirsty, and ice costs more.' },
  marathon:   { name: 'Marathon',          icon: '🏃', desc: 'Thousands of runners pass the park.' },
  festival:   { name: 'Boardwalk Festival',icon: '🎡', desc: 'Music and crowds on the boardwalk.' },
  parade:     { name: 'Street Parade',     icon: '🎺', desc: 'A parade marches past your corner.' },
  lemonglut:  { name: 'Lemon Glut',        icon: '🍋', desc: 'Farmers have too many lemons. Lemons are cheap today.' },
  sugarshort: { name: 'Sugar Shortage',    icon: '📉', desc: 'Sugar costs nearly double today.' },
};

// ---------- days ----------
export function dayInfo(seed, day) {
  // heatwaves come in streaks: one chance per 8-day block
  const b = Math.floor((day - 1) / 8);
  const hwStart = b * 8 + 3 + Math.floor(hash(seed, b, 11) * 4);
  const hwLen = 2 + (hash(seed, b, 12) < 0.5 ? 1 : 0);
  let event = null;
  if (day > 3 && hash(seed, b, 10) < 0.6 && day >= hwStart && day < hwStart + hwLen) event = 'heatwave';
  if (!event && day > 2) {
    const h = hash(seed, day, 20);
    if (h < 0.08) event = 'marathon';
    else if (h < 0.16) event = 'festival';
    else if (h < 0.22) event = 'parade';
    else if (h < 0.28) event = 'lemonglut';
    else if (h < 0.33) event = 'sugarshort';
  }
  const gameday = day > 2 && hash(seed, day, 21) < 0.3;

  let fw;
  const wr = hash(seed, day, 30);
  if (event === 'heatwave') fw = 'sunny';
  else fw = wr < 0.38 ? 'sunny' : wr < 0.62 ? 'partly' : wr < 0.79 ? 'cloudy' : wr < 0.94 ? 'rain' : 'storm';
  if (day === 1) fw = 'sunny';
  if (day === 2 && (fw === 'rain' || fw === 'storm' || fw === 'cloudy')) fw = 'partly';
  const phase = hash(seed, 0, 31) * 6.28;
  let ft = 76 + 6 * Math.sin(day * 0.21 + phase) + (hash(seed, day, 32) - 0.5) * 8;
  ft += { sunny: 5, partly: 1, cloudy: -3, rain: -8, storm: -10 }[fw];
  if (event === 'heatwave') ft = 96 + hash(seed, day, 33) * 8;
  if (day === 1) ft = 80;
  ft = Math.round(clamp(ft, 55, 104));

  // actual weather drifts from the forecast
  let aw = fw;
  const shift = hash(seed, day, 34);
  if (event !== 'heatwave' && day > 2 && shift < 0.22) {
    const i = WEATHER_ORDER.indexOf(fw) + (hash(seed, day, 35) < 0.5 ? -1 : 1);
    aw = WEATHER_ORDER[clamp(i, 0, 4)];
  }
  let at = ft + Math.round((hash(seed, day, 36) - 0.5) * 10);
  if (aw !== fw) at += WEATHER_ORDER.indexOf(fw) < WEATHER_ORDER.indexOf(aw) ? -3 : 3;
  if (day === 1) at = ft;
  at = clamp(at, 52, 106);

  // supply prices wander smoothly
  const prices = {};
  SUPPLY_KEYS.forEach((k, i) => {
    const p1 = hash(seed, i, 40) * 6.28, p2 = hash(seed, i, 41) * 6.28;
    let m = 1 + 0.2 * Math.sin(day * 0.37 + p1) + 0.09 * Math.sin(day * 1.31 + p2);
    if (k === 'ice' && event === 'heatwave') m *= 1.45;
    if (k === 'lemons' && event === 'lemonglut') m *= 0.55;
    if (k === 'sugar' && event === 'sugarshort') m *= 1.9;
    prices[k] = SUPPLIES[k].base * m;
  });
  return { day, event, gameday, forecast: { weather: fw, temp: ft }, actual: { weather: aw, temp: at }, prices };
}

export function packPrice(prices, key, i) {
  const s = SUPPLIES[key];
  return round2(prices[key] * s.packs[i] * s.disc[i]);
}

// ---------- state ----------
export function newGame(mode = 'season', seed = (Math.random() * 2 ** 31) | 0) {
  return {
    v: SAVE_VERSION, mode, seed, day: 1, cash: START_CASH, rep: 40,
    inv: { lemons: 0, sugar: 0, ice: 0, cups: 0 },
    recipe: { lemons: 5, sugar: 4, ice: 4, price: 1.0 },
    owned: { corner: true },
    stands: { corner: { open: true, helpers: 0, level: 0, price: null } },
    here: 'corner',
    equip: {},
    stats: { cups: 0, revenue: 0, bestDay: 0, bestCups: 0, soldoutStreak: 0, noSoldoutDays: 0, lemonsBought: 0, peakCash: START_CASH, heatwaveBest: 0, stormProfit: false, rivalsBeaten: 0 },
    rival: null,
    history: [],
    spent: { supplies: 0, invest: 0 },
    debt: 0,
    lastResult: null,
    over: false,
  };
}

export function migrate(s) {
  if (!s || typeof s !== 'object') return null;
  const base = newGame(s.mode || 'season', s.seed || 1);
  const out = { ...base, ...s };
  out.inv = { ...base.inv, ...(s.inv || {}) };
  out.recipe = { ...base.recipe, ...(s.recipe || {}) };
  out.owned = { ...base.owned, ...(s.owned || {}) };
  out.stands = { ...base.stands, ...(s.stands || {}) };
  out.equip = { ...(s.equip || {}) };
  out.stats = { ...base.stats, ...(s.stats || {}) };
  out.history = Array.isArray(s.history) ? s.history : [];
  out.spent = { supplies: 0, invest: 0, ...(s.spent || {}) };
  out.debt = +s.debt || 0;
  out.rival = s.rival && LOCATIONS[s.rival.key] ? s.rival : null;
  for (const k of Object.keys(out.stands)) out.stands[k] = { open: false, helpers: 0, level: 0, price: null, ...out.stands[k] };
  if (!out.owned[out.here]) out.here = 'corner';
  out.v = SAVE_VERSION;
  return out;
}

export function today(state) { return dayInfo(state.seed, state.day); }
export function shownForecast(state, info = today(state)) {
  return state.equip.radio ? info.actual : info.forecast;
}

export function buy(state, key, i, info = today(state)) {
  const cost = packPrice(info.prices, key, i);
  if (cost > state.cash + 1e-9) return false;
  state.cash = round2(state.cash - cost);
  state.inv[key] += SUPPLIES[key].packs[i];
  state.spent.supplies = round2(state.spent.supplies + cost);
  if (key === 'lemons') state.stats.lemonsBought += SUPPLIES[key].packs[i];
  return true;
}

export function buyLocation(state, key) {
  const L = LOCATIONS[key];
  if (state.owned[key] || state.cash < L.cost) return false;
  state.cash = round2(state.cash - L.cost);
  state.owned[key] = true;
  state.spent.invest += L.cost;
  state.stands[key] = { open: false, helpers: 0, level: 0, price: null };
  return true;
}
export function buyEquip(state, key) {
  const E = EQUIPMENT[key];
  if (state.equip[key] || state.cash < E.cost) return false;
  state.cash = round2(state.cash - E.cost);
  state.equip[key] = true;
  state.spent.invest += E.cost;
  return true;
}

export const cupsPerPitcher = (state) => (state.equip.juicer ? 13 : 10);

export function costPerCup(state, prices, recipe = state.recipe) {
  const cpp = cupsPerPitcher(state);
  return recipe.lemons * prices.lemons / cpp + recipe.sugar * prices.sugar / cpp + recipe.ice * prices.ice + prices.cups;
}

// stands that will actually open, and staffing problems
export function openStands(state) {
  return LOCATION_KEYS.filter((k) => state.owned[k] && state.stands[k] && state.stands[k].open && (k === state.here || state.stands[k].helpers > 0));
}
// Endless mode: the town slowly grows (more people, higher rent).
export function growth(state) { return state.mode === 'endless' ? 1 + Math.max(0, state.day - 1) * 0.012 : 1; }

export function dailyCosts(state) {
  let rent = 0, wages = 0;
  for (const k of LOCATION_KEYS) {
    if (!state.owned[k] || !state.stands[k]) continue;
    const st = state.stands[k];
    const opened = st.open && (k === state.here || st.helpers > 0);
    if (opened) { rent += LOCATIONS[k].rent; wages += st.helpers * HELPER_WAGE; }
  }
  rent = Math.round(rent * growth(state));
  return { rent, wages, total: rent + wages };
}
export function serveRate(state, key) {
  const st = state.stands[key];
  const people = (key === state.here ? 1 : 0) + st.helpers;
  let r = 16 + Math.max(0, people - 1) * 11;
  if (state.equip.tap) r *= 1.6;
  r *= 1 + 0.2 * (st.level || 0);
  return r; // cups per hour
}

export function heatOf(temp) { return clamp((temp - 55) / 40, 0, 1.3); }

export function eventMult(info, key) {
  let m = 1;
  if (info.event === 'marathon' && key === 'park') m *= 2.6;
  if (info.event === 'festival' && key === 'beach') m *= 2.2;
  if (info.event === 'parade' && key === 'corner') m *= 2.3;
  if (key === 'stadium') m *= info.gameday ? 3.2 : 0.55;
  return m;
}

// Expected passersby (used by the UI hint and by bots; the real day adds noise).
export function expectedTraffic(state, key, weather, temp, info) {
  const L = LOCATIONS[key];
  const heat = heatAt(key, heatOf(temp));
  let t = L.base * wx(key, weather).traffic * (0.55 + 0.75 * Math.pow(heat, L.heatSens)) * (0.6 + state.rep / 100 * 0.8);
  t *= 1 + 0.15 * ((state.stands[key] && state.stands[key].level) || 0);
  t *= 1 + 0.1 * ((state.stands[key] && state.stands[key].loyal) || 0);
  if (state.equip.sign) t *= 1.12;
  if (state.equip.neon) t *= 1.2;
  t *= eventMult(info, key) * growth(state);
  return t;
}

export const REASONS = {
  yum:     { text: 'Delicious!', emoji: '😋', good: true },
  good:    { text: 'Pretty good', emoji: '🙂', good: true },
  ok:      { text: 'It\'s okay', emoji: '😐', good: true },
  sour:    { text: 'Too sour!', emoji: '😖' },
  sweet:   { text: 'Too sweet!', emoji: '🤢' },
  watery:  { text: 'Watery…', emoji: '😕' },
  strong:  { text: 'Way too strong', emoji: '😵' },
  warm:    { text: 'It\'s warm!', emoji: '🥵' },
  icy:     { text: 'All ice!', emoji: '🥶' },
  pricey:  { text: 'Too pricey', emoji: '💸' },
  soldout: { text: 'Sold out?!', emoji: '😢' },
  line:    { text: 'Line\'s too long', emoji: '⏳' },
  rival:   { text: 'Went to the rival', emoji: '🏃' },
};

function tasteOf(recipe, iceUsed, temp, r) {
  const pS = 1.2 + gauss(r) * 0.18;           // preferred lemon:sugar ratio
  const pL = 5 + gauss(r) * 0.7;              // preferred strength (lemons per pitcher)
  const pI = temp / 20 + gauss(r) * 0.6;      // preferred ice per cup
  const ratio = recipe.lemons / Math.max(0.5, recipe.sugar);
  const dS = (ratio - pS) / 0.45, dL = (recipe.lemons - pL) / 2.0, dI = (iceUsed - pI) / 2.4;
  const pen = dS * dS * 0.5 + dL * dL * 0.35 + dI * dI * 0.32;
  const taste = clamp(1 - pen, 0, 1);
  const parts = [[Math.abs(dS) * 0.71, dS > 0 ? 'sour' : 'sweet'], [Math.abs(dL) * 0.59, dL > 0 ? 'strong' : 'watery'], [Math.abs(dI) * 0.57, dI > 0 ? 'icy' : 'warm']];
  parts.sort((a, b) => b[0] - a[0]);
  return { taste, flaw: parts[0][1] };
}

// Run the whole day. Mutates state and returns {events, summary}.
export function runDay(state) {
  const info = today(state);
  const r = mulberry(state.seed * 7 + state.day * 7919 + 17);
  const { weather, temp } = info.actual;
  const heat = heatOf(temp);
  const stands = openStands(state);
  const recipe = { ...state.recipe };
  const prices = {}; stands.forEach((k) => (prices[k] = priceAt(state, k)));
  const cpp = cupsPerPitcher(state);
  const costs = dailyCosts(state);
  const startInv = { ...state.inv };

  // customers across all open stands, sorted by time
  const people = [];
  for (const key of stands) {
    const L = LOCATIONS[key];
    const n = Math.max(0, Math.round(expectedTraffic(state, key, weather, temp, info) * (0.88 + r() * 0.24)));
    for (let i = 0; i < n; i++) {
      // traffic peaks in the warm afternoon
      const t = r() < 0.3 ? r() * 0.999 : clamp((r() + r() + r()) / 3 * 1.1 - 0.02 + (r() - 0.5) * 0.1, 0, 0.999);
      people.push({ key, t, wealth: L.wealth });
    }
  }
  people.sort((a, b) => a.t - b.t);

  const inv = state.inv;
  let pitcher = 0;
  const served = {}; stands.forEach((k) => (served[k] = new Array(HOURS).fill(0)));
  const events = [];
  const tally = {}; Object.keys(REASONS).forEach((k) => (tally[k] = 0));
  const perStand = {}; stands.forEach((k) => (perStand[k] = { cups: 0, revenue: 0, people: 0 }));
  let satSum = 0, buyers = 0, stoppers = 0, cupsSold = 0, revenue = 0;
  const shade = state.equip.umbrella && (weather === 'sunny' || weather === 'partly') ? 1.15 : 1;
  const repBoost = 0.85 + state.rep / 330;

  let rivalCups = 0, soldOutAt = null;
  const rivalBefore = state.rival ? { ...state.rival } : null;
  for (const p of people) {
    perStand[p.key].people++;
    const thirst = r();
    const h = heatAt(p.key, heat);
    const stopP = clamp((0.18 + 0.55 * thirst * (0.4 + h) + state.rep / 500) * wx(p.key, weather).stop * (LOCATIONS[p.key].indoor ? 1 : shade), 0.04, 0.95);
    if (r() > stopP) { events.push({ t: p.t, key: p.key, kind: 'pass' }); continue; }
    stoppers++;
    const price = prices[p.key];
    const wtp = p.wealth * (0.6 + 0.75 * h) * repBoost * Math.exp(gauss(r) * 0.22) * (info.event === 'heatwave' ? 1.1 : 1);
    let reason;
    const rv = state.rival && state.rival.key === p.key ? state.rival : null;
    if (rv && r() < rivalPull(state, price)) { reason = 'rival'; rivalCups++; }
    else if (price > wtp) reason = 'pricey';
    else {
      const hr = Math.min(HOURS - 1, Math.floor(p.t * HOURS));
      if (served[p.key][hr] >= serveRate(state, p.key)) reason = 'line';
      else {
        if (pitcher <= 0 && inv.lemons >= recipe.lemons && inv.sugar >= recipe.sugar) {
          inv.lemons -= recipe.lemons; inv.sugar -= recipe.sugar; pitcher = cpp;
        }
        if (pitcher <= 0 || inv.cups <= 0) reason = 'soldout';
        else {
          const iceUsed = Math.min(recipe.ice, inv.ice);
          inv.ice -= iceUsed; inv.cups--; pitcher--;
          served[p.key][hr]++;
          cupsSold++; revenue += price; perStand[p.key].cups++; perStand[p.key].revenue += price;
          const { taste, flaw } = tasteOf(recipe, iceUsed, temp, r);
          const fair = clamp(1 - price / wtp, 0, 1);
          const sat = clamp(taste * 0.85 + fair * 0.3, 0, 1);
          satSum += sat; buyers++;
          reason = sat >= 0.8 ? 'yum' : sat >= 0.62 ? 'good' : taste >= 0.6 ? 'ok' : flaw;
        }
      }
    }
    tally[reason]++;
    if (reason === 'soldout' && soldOutAt == null) soldOutAt = p.t;
    const paid = !['pricey', 'line', 'soldout', 'rival'].includes(reason);
    events.push({ t: p.t, key: p.key, kind: REASONS[reason].good ? 'buy' : 'no', reason, paid, price });
  }

  // reputation carries over
  const lost = tally.soldout + tally.line;
  const avgSat = buyers ? satSum / buyers : 0;
  const prevRep = state.rep;
  if (buyers > 0) {
    const target = clamp(avgSat * 112 - (lost / Math.max(1, stoppers)) * 35 - (tally.pricey / Math.max(1, stoppers)) * 10, 0, 100);
    state.rep = clamp(state.rep + (target - state.rep) * 0.3, 0, 100);
  } else if (stands.length) {
    state.rep = clamp(state.rep - 2, 0, 100);
  }
  state.rep = Math.round(state.rep * 10) / 10;

  revenue = round2(revenue);
  state.cash = round2(state.cash + revenue - costs.total);

  // overnight: ice melts, lemons spoil, ice machine refills
  const melted = state.equip.cooler ? Math.floor(inv.ice * 0.4) : inv.ice;
  inv.ice -= melted;
  const spoiled = state.equip.fridge ? 0 : Math.floor(inv.lemons * 0.2);
  inv.lemons -= spoiled;
  if (state.equip.icemaker) inv.ice += 400;

  const supplies = round2(state.spent.supplies);
  const profit = round2(revenue - costs.total - supplies);
  state.spent = { supplies: 0, invest: 0 };
  // family loan: half of each profitable day goes to paying it back
  let repaid = 0;
  if (state.debt > 0 && profit > 0) {
    repaid = round2(Math.min(state.debt, profit * 0.5, Math.max(0, state.cash)));
    state.cash = round2(state.cash - repaid); state.debt = round2(state.debt - repaid);
  }
  const rivalNews = rivalDay(state, perStand, rivalCups, stands);
  const summary = {
    rival: rivalBefore, rivalCups, rivalNews, soldOutAt,
    day: state.day, weather, temp, forecast: info.forecast, event: info.event, gameday: info.gameday,
    stands, perStand, cups: cupsSold, revenue, supplies, repaid, debt: state.debt, rent: costs.rent, wages: costs.wages, profit,
    people: people.length, stoppers, tally, rep: state.rep, repDelta: Math.round((state.rep - prevRep) * 10) / 10,
    melted, spoiled, avgSat: Math.round(avgSat * 100), price: recipe.price, prices, recipe,
    used: { lemons: startInv.lemons - inv.lemons - spoiled, sugar: startInv.sugar - inv.sugar },
  };

  // stats
  const st = state.stats;
  st.cups += cupsSold; st.revenue = round2(st.revenue + revenue);
  st.bestDay = Math.max(st.bestDay, profit); st.bestCups = Math.max(st.bestCups, cupsSold);
  if (tally.soldout > 0) st.noSoldoutDays = 0; else if (cupsSold > 0) st.noSoldoutDays++;
  st.peakCash = Math.max(st.peakCash, state.cash);
  if (info.event === 'heatwave') st.heatwaveBest = Math.max(st.heatwaveBest, cupsSold);
  if (weather === 'storm' && profit > 0) st.stormProfit = true;

  state.history.push({ day: state.day, profit, cups: cupsSold, rep: state.rep, cash: state.cash });
  if (state.history.length > 400) state.history.shift();
  state.lastResult = summary;
  state.day++;
  if (state.mode === 'season' && state.day > SEASON_DAYS) state.over = true;
  return { events, summary };
}

// ---------- rival stands ----------
export const RIVAL_NAMES = ['Sunny Sips', 'The Squeeze', 'Pucker Up', 'Zest Express', 'Citrus Cart', 'Lemon Drop Co.', 'Twist & Shout', 'The Juice Box'];
// share of stoppers at a contested spot who walk over to the rival
export function rivalPull(state, price) {
  const rv = state.rival;
  if (!rv) return 0;
  return clamp(0.5 + (price - rv.price) / rv.price * 1.6 + (rv.rep - state.rep) / 110, 0.06, 0.85);
}
// after the day: rival loses heart when you outsell it, leaves when its lease ends; maybe a new one arrives
function rivalDay(state, perStand, rivalCups, stands) {
  let news = null;
  const rv = state.rival;
  if (rv) {
    const mine = perStand[rv.key] ? perStand[rv.key].cups : 0;
    if (stands.includes(rv.key) && mine > rivalCups) rv.hp--;
    rv.days--;
    if (rv.hp <= 0) {
      news = { kind: 'beaten', name: rv.name, key: rv.key };
      state.stats.rivalsBeaten++;
      const st = state.stands[rv.key]; if (st) st.loyal = Math.min(5, (st.loyal || 0) + 1);
      state.rep = Math.min(100, state.rep + 4);
      state.rival = null;
    } else if (rv.days <= 0) { news = { kind: 'left', name: rv.name, key: rv.key }; state.rival = null; }
  }
  const d = state.day;
  const chance = state.mode === 'endless' ? Math.min(0.3, 0.12 + d * 0.0015) : 0.12;
  if (!state.rival && !news && d >= 6 && hash(state.seed, d, 50) < chance) {
    const keys = LOCATION_KEYS.filter((k) => state.owned[k]);
    const key = keys[Math.floor(hash(state.seed, d, 51) * keys.length)];
    const tough = Math.min(1, d / 150);
    const price = Math.round(LOCATIONS[key].wealth * (0.98 - 0.2 * tough) * 20) / 20;
    state.rival = {
      name: RIVAL_NAMES[Math.floor(hash(state.seed, d, 52) * RIVAL_NAMES.length)], key, price,
      rep: Math.round(Math.min(95, 50 + 40 * tough + hash(state.seed, d, 53) * 10)),
      hp: 3 + Math.floor(tough * 3), days: 7,
    };
    state.stats.rivalsSeen = (state.stats.rivalsSeen || 0) + 1;
    news = { kind: 'arrived', name: state.rival.name, key };
  }
  return news;
}

// Season targets (calibrated by tools/balance.mjs)
export const LOAN = 40;
export function takeLoan(state) { state.cash = round2(state.cash + LOAN); state.debt = round2((state.debt || 0) + LOAN); }
export const worth = (state) => round2(state.cash - (state.debt || 0));
// the cheapest way to make anything at all: one small pack of whatever is missing for one pitcher
export function starterCost(state, info = today(state)) {
  const r = state.recipe, need = { lemons: r.lemons, sugar: r.sugar, ice: r.ice, cups: 1 };
  let c = 0;
  for (const k of SUPPLY_KEYS) if (state.inv[k] < need[k]) c += packPrice(info.prices, k, 0);
  return round2(c);
}
export const TARGETS = { bronze: 1200, silver: 2200, gold: 3500 };
export function medalFor(cash) {
  return cash >= TARGETS.gold ? 'gold' : cash >= TARGETS.silver ? 'silver' : cash >= TARGETS.bronze ? 'bronze' : null;
}

// Rough demand estimate for one-tap "stock up" and bots.
export function estimateStand(state, key, info = today(state)) {
  const f = shownForecast(state, info);
  const h = heatAt(key, heatOf(f.temp));
  const n = expectedTraffic(state, key, f.weather, f.temp, info);
  const stopP = clamp((0.18 + 0.55 * 0.5 * (0.4 + h) + state.rep / 500) * wx(key, f.weather).stop, 0.04, 0.95);
  const wtpMed = LOCATIONS[key].wealth * (0.6 + 0.75 * h) * (0.85 + state.rep / 330);
  // share of stoppers whose willingness beats the price (lognormal, sigma .22)
  const z = Math.log(priceAt(state, key) / wtpMed) / 0.22;
  let accept = 1 - normCdf(z);
  if (state.rival && state.rival.key === key) accept *= 1 - rivalPull(state, priceAt(state, key));
  const cap = serveRate(state, key) * HOURS * 0.8;
  return Math.min(cap, n * stopP * accept);
}
export function estimateCups(state, info = today(state)) {
  let total = 0;
  for (const key of openStands(state)) total += estimateStand(state, key, info);
  return Math.round(total);
}
function normCdf(z) { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }

// Buy enough for N cups with the cheapest pack mix (greedy: big packs first while they fit, else smallest).
export function stockFor(state, cups, info = today(state)) {
  const cpp = cupsPerPitcher(state);
  const need = {
    lemons: Math.ceil(cups / cpp) * state.recipe.lemons,
    sugar: Math.ceil(cups / cpp) * state.recipe.sugar,
    ice: cups * state.recipe.ice,
    cups,
  };
  const bought = [];
  for (const k of SUPPLY_KEYS) {
    let missing = need[k] - state.inv[k];
    const packs = SUPPLIES[k].packs;
    let guard = 0;
    while (missing > 0 && guard++ < 50) {
      let i = packs.length - 1;
      while (i > 0 && packs[i] > missing * 1.15) i--;
      if (!buy(state, k, i, info)) { if (i > 0 && buy(state, k, 0, info)) { missing -= packs[0]; bought.push([k, 0]); continue; } break; }
      missing -= packs[i]; bought.push([k, i]);
    }
  }
  return bought;
}

// Short morning tip that reacts to the last day.
export function tipFor(state) {
  const R = state.lastResult;
  if (!R) return 'Buy lemons, sugar, ice and cups, then open the stand. "Stock up" buys about the right amount for today\'s forecast.';
  const t = R.tally;
  const worst = Object.entries(t).filter(([k]) => !REASONS[k].good).sort((a, b) => b[1] - a[1])[0];
  if (!worst || worst[1] < 3) return 'Customers were happy yesterday. Try nudging the price up a little.';
  const map = {
    pricey: 'Lots of people said "Too pricey". Lower the price, or wait for a hotter day.',
    soldout: 'You sold out! Buy more supplies (check lemons, sugar, cups and ice).',
    line: 'The line was too long. A helper or a Second Tap serves people faster.',
    rival: 'Customers went to the rival. Match their price, or win them back with a better reputation.',
    sour: 'Too sour: add sugar or use fewer lemons.',
    sweet: 'Too sweet: use less sugar or more lemons.',
    watery: 'Watery: use more lemons per pitcher (and keep sugar in step).',
    strong: 'Too strong: use fewer lemons (and a little less sugar).',
    warm: 'Warm drinks: add more ice per cup, especially on hot days.',
    icy: 'Too icy: use less ice per cup on cool days.',
  };
  return map[worst[0]] || '';
}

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
  berries: { name: 'Strawberries', unit: 'berry', icon: '🍓', base: 0.2, packs: [12, 36, 90], disc: [1, 0.93, 0.85], drink: 'pink' },
  tea:    { name: 'Tea bags', unit: 'bag',   icon: '🍵', base: 0.09, packs: [20, 60, 150], disc: [1, 0.93, 0.85], drink: 'tea' },
  cookies: { name: 'Cookies', unit: 'cookie', icon: '🍪', base: 0.24, packs: [12, 36, 96], disc: [1, 0.93, 0.85], snack: true },
};
export const SUPPLY_KEYS = ['lemons', 'sugar', 'ice', 'cups', 'berries', 'tea', 'cookies'];

// ---------- cookies: a snack on the side ----------
// Bought ready-baked by the dozen. A customer who buys a drink may add a cookie: more at lunchtime,
// on cool days and on busy event days. On cool days a full cookie jar also makes a few more people stop.
// A third of leftover cookies go stale overnight.
export const COOKIE = { cost: 120, price: 0.75, stale: 0.3 };
export const COOKIE_DEFAULTS = { owned: false, on: false, price: 0.75 };
export const cookiesOn = (state) => !!(state.cookies && state.cookies.owned && state.cookies.on);
export function buyCookies(state) {
  if (state.cookies.owned || state.cash < COOKIE.cost) return false;
  state.cash = round2(state.cash - COOKIE.cost);
  state.cookies.owned = true; state.cookies.on = true; state.spent.invest += COOKIE.cost;
  return true;
}
// chance that a drink buyer at time t (0..1 of the day) wants a cookie, before price
export function cookieAppetite(t, heat, info, key) {
  const lunch = t >= 0.2 && t < 0.55 ? 1.35 : t >= 0.7 ? 1.1 : 0.9;
  const cool = 1.2 - 0.35 * Math.min(1, heat);
  const ev = (info.event === 'marathon' && key === 'park') || (info.event === 'festival' && key === 'beach') || (info.event === 'parade' && key === 'corner') ? 1.3
    : info.gameday && key === 'stadium' ? 1.2 : 1;
  return 0.2 * lunch * cool * ev;
}
const cookieWtpMed = (wealth, rep) => wealth * 0.9 * (0.85 + rep / 330);
// cookie price at a stand moves with that stand's own price, like the other drinks
export function cookiePriceAt(state, key) {
  const ratio = priceAt(state, key) / Math.max(0.05, state.recipe.price);
  return round2(state.cookies.price * ratio);
}

// ---------- the menu ----------
// Each drink has pitcher ingredients (per pitcher), ice per cup and a price. Customers each have a favorite.
export const DRINKS = {
  classic: { name: 'Lemonade', short: 'Lemonade', icon: '🍋', cost: 0, ings: ['lemons', 'sugar'], wtp: 1.0, color: '#ffe14d',
    desc: 'The classic.' },
  pink: { name: 'Pink Lemonade', short: 'Pink', icon: '🍓', cost: 150, ings: ['lemons', 'sugar', 'berries'], wtp: 1.25, color: '#ff8fb1',
    desc: 'Lemons, sugar and strawberries. Families at the park, the corner and the boardwalk love it, and it sells for more.' },
  tea: { name: 'Iced Tea', short: 'Iced Tea', icon: '🧋', cost: 300, ings: ['tea', 'sugar'], wtp: 0.95, color: '#b5651d',
    desc: 'Cheap to brew. Shoppers, travelers and sports fans like it, and it sells better on cooler days.' },
};
export const DRINK_KEYS = ['classic', 'pink', 'tea'];
export const DRINK_DEFAULTS = {
  pink: { owned: false, on: false, lemons: 4, sugar: 5, berries: 4, ice: 4, price: 1.25 },
  tea: { owned: false, on: false, tea: 4, sugar: 3, ice: 5, price: 0.95 },
};
export const recipeOf = (state, d) => (d === 'classic' ? state.recipe : state.drinks[d]);
export const drinkOwned = (state, d) => d === 'classic' || !!(state.drinks[d] && state.drinks[d].owned);
export function menu(state) {
  const m = DRINK_KEYS.filter((d) => drinkOwned(state, d) && recipeOf(state, d).on !== false);
  return m.length ? m : ['classic'];
}
export function buyDrink(state, d) {
  if (drinkOwned(state, d) || state.cash < DRINKS[d].cost) return false;
  state.cash = round2(state.cash - DRINKS[d].cost);
  state.drinks[d].owned = true; state.drinks[d].on = true; state.spent.invest += DRINKS[d].cost;
  return true;
}
// how much each kind of customer at a spot prefers each drink
export function drinkWeights(key, temp) {
  const family = key === 'park' || key === 'beach' || key === 'corner';
  const sitdown = key === 'mall' || key === 'airport' || key === 'stadium';
  return { classic: 1, pink: 0.75 * (family ? 1.5 : 1), tea: 0.6 * (sitdown ? 1.7 : 1) * (temp < 75 ? 1.4 : temp > 92 ? 0.8 : 1) };
}
// stop and price multipliers: lemonade is everyone's baseline; finding a different favorite is a bonus,
// being handed a drink you didn't want (when there's no lemonade) is a small minus
export function drinkFit(fav, d) {
  if (d === fav) return fav === 'classic' ? { stop: 1, wtp: 1 } : { stop: 1.3, wtp: DRINKS[d].wtp * 1.1 };
  if (d === 'classic') return { stop: 1, wtp: 1 };
  return { stop: 0.85, wtp: DRINKS[d].wtp * 0.9 };
}
// the drink a customer whose favorite is fav gets from this menu
function drinkServed(menuList, fav) { return menuList.includes(fav) ? fav : menuList.includes('classic') ? 'classic' : menuList[0]; }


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
// A stand's own price is the lemonade price there; other drinks scale with it.
export const priceAt = (state, key) => (state.stands[key] && state.stands[key].price != null ? state.stands[key].price : state.recipe.price);
export function drinkPriceAt(state, key, d) {
  if (d === 'classic') return priceAt(state, key);
  const ratio = priceAt(state, key) / Math.max(0.05, state.recipe.price);
  return round2(recipeOf(state, d).price * ratio);
}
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

// ---------- staff: hires with traits ----------
// Each stand keeps a crew list; any helpers beyond it (old saves, the simple +/-) count as Steady.
// speed = cups an hour that helper adds; stop/wtp/cookie multiply what happens at that stand.
export const TRAITS = {
  steady:  { name: 'Steady',   icon: '🙂', wage: 15, speed: 11, desc: 'Reliable all-rounder. Adds 11 cups an hour.' },
  rookie:  { name: 'Rookie',   icon: '🐣', wage: 9,  speed: 7,  desc: 'Cheap but slow. Adds 7 cups an hour.' },
  speedy:  { name: 'Speedy',   icon: '⚡', wage: 21, speed: 18, desc: 'Fast hands. Adds 18 cups an hour.' },
  charmer: { name: 'Charmer',  icon: '😄', wage: 17, speed: 11, stop: 1.12, desc: 'Waves people over: 12% more stop at this stand. Adds 11 cups an hour.' },
  seller:  { name: 'Upseller', icon: '💬', wage: 21, speed: 10, wtp: 1.05, cookie: 1.5, desc: 'Customers here pay 5% more and buy half again as many cookies.' },
};
export const TRAIT_KEYS = Object.keys(TRAITS);
export const MAX_HELPERS = 3;
const STAFF_NAMES = ['Ava', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivy', 'Jo', 'Kai', 'Lina', 'Milo', 'Nia', 'Omar', 'Pia', 'Quinn', 'Rosa', 'Sam', 'Tess', 'Uma', 'Vic', 'Wren', 'Yuki', 'Zed'];
export function crewAt(state, key) {
  const st = state.stands[key];
  if (!st) return [];
  const c = (st.crew || []).slice(0, st.helpers);
  // helpers added without a hire (old saves, auto-opened stands) are Steady, with a stable name
  const li = LOCATION_KEYS.indexOf(key);
  while (c.length < st.helpers) c.push({ name: STAFF_NAMES[Math.floor(hash(state.seed, li, 90 + c.length) * STAFF_NAMES.length)], trait: 'steady' });
  return c;
}
export function standMods(state, key) {
  const m = { stop: 1, wtp: 1, cookie: 1 };
  for (const h of crewAt(state, key)) { const T = TRAITS[h.trait] || TRAITS.steady; m.stop *= T.stop || 1; m.wtp *= T.wtp || 1; m.cookie *= T.cookie || 1; }
  return m;
}
// today's three applicants for a stand (deterministic per seed, day and spot)
export function applicants(state, key) {
  const li = LOCATION_KEYS.indexOf(key);
  const out = [];
  let weights = [['steady', 3], ['rookie', 2], ['speedy', 2], ['charmer', 2], ['seller', 2]];
  // no two applicants share a name, and none shares a name with the crew already here
  const taken = new Set(state.stands[key] ? crewAt(state, key).map((c) => c.name) : []);
  for (let i = 0; i < 3; i++) {
    // three different traits each day: draw without replacement
    const tot = weights.reduce((a, [, w]) => a + w, 0);
    let roll = hash(state.seed, state.day * 16 + li, 70 + i) * tot, trait = weights[weights.length - 1][0];
    for (const [t, w] of weights) { if (roll < w) { trait = t; break; } roll -= w; }
    weights = weights.filter(([t]) => t !== trait);
    let ni = Math.floor(hash(state.seed, state.day * 16 + li, 80 + i) * STAFF_NAMES.length);
    for (let k = 0; k < STAFF_NAMES.length && taken.has(STAFF_NAMES[ni]); k++) ni = (ni + 1) % STAFF_NAMES.length;
    const name = STAFF_NAMES[ni];
    taken.add(name);
    out.push({ name, trait });
  }
  return out;
}
export function hire(state, key, who) {
  const st = state.stands[key];
  if (!st || st.helpers >= MAX_HELPERS) return false;
  st.crew = crewAt(state, key);
  st.crew.push({ name: who.name, trait: who.trait });
  st.helpers = st.crew.length;
  return true;
}
export function letGo(state, key, i) {
  const st = state.stands[key];
  if (!st || i < 0 || i >= st.helpers) return false;
  st.crew = crewAt(state, key);
  st.crew.splice(i, 1);
  st.helpers = st.crew.length;
  // at least one stand has to open: if that was the last one, yours opens again
  if (!openStands(state).length) state.stands[state.here].open = true;
  return true;
}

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

// ---------- city-wide events: several days long, announced ahead ----------
export const CITY_EVENTS = {
  fair:       { name: 'Summer Fair',        icon: '🎪', len: 3, desc: 'The whole city is out: 30% more people at every outdoor stand.' },
  tourists:   { name: 'Tourist Week',       icon: '🧳', len: 5, desc: 'Visitors with money to spend: people pay about 15% more everywhere.' },
  roadworks:  { name: 'Roadworks',          icon: '🚧', len: 4, desc: 'The street is dug up: 45% fewer people at one spot.' },
  convention: { name: 'Convention in Town', icon: '🏨', len: 3, desc: 'Crowds of visitors: 50% more people at the mall and the airport, 10% more elsewhere.' },
};
const CITY_KEYS = Object.keys(CITY_EVENTS);
const ROADWORK_SPOTS = ['corner', 'park', 'beach', 'stadium'];
export const CITY_NOTICE = 4; // days of warning
// one chance per 12-day block from day 6
function cityBlock(seed, b) {
  if (hash(seed, b, 60) > 0.8) return null;
  const key = CITY_KEYS[Math.floor(hash(seed, b, 61) * CITY_KEYS.length)];
  const len = CITY_EVENTS[key].len;
  const start = 6 + b * 12 + 2 + Math.floor(hash(seed, b, 62) * (12 - len - 2));
  const spot = key === 'roadworks' ? ROADWORK_SPOTS[Math.floor(hash(seed, b, 63) * ROADWORK_SPOTS.length)] : null;
  return { key, spot, start, end: start + len - 1 };
}
export function cityOn(seed, day) {
  if (day < 6) return null;
  const c = cityBlock(seed, Math.floor((day - 6) / 12));
  return c && day >= c.start && day <= c.end ? { ...c, dayOf: day - c.start + 1 } : null;
}
// the next city event starting within the notice window (not one already running)
export function cityAhead(seed, day) {
  for (let d = day + 1; d <= day + CITY_NOTICE; d++) { const c = cityOn(seed, d); if (c && c.start === d) return { ...c, inDays: d - day }; }
  return null;
}
export function cityTraffic(city, key) {
  if (!city) return 1;
  if (city.key === 'fair') return LOCATIONS[key].indoor ? 1 : 1.3;
  if (city.key === 'roadworks') return key === city.spot ? 0.55 : 1;
  if (city.key === 'convention') return LOCATIONS[key].indoor ? 1.5 : 1.1;
  return 1;
}
export const cityWealth = (city) => (city && city.key === 'tourists' ? 1.15 : 1);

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
  return { day, event, gameday, city: cityOn(seed, day), forecast: { weather: fw, temp: ft }, actual: { weather: aw, temp: at }, prices };
}

export function packPrice(prices, key, i) {
  const s = SUPPLIES[key];
  return round2(prices[key] * s.packs[i] * s.disc[i]);
}

// ---------- state ----------
export function newGame(mode = 'season', seed = (Math.random() * 2 ** 31) | 0) {
  return {
    v: SAVE_VERSION, mode, seed, day: 1, cash: START_CASH, rep: 40,
    inv: { lemons: 0, sugar: 0, ice: 0, cups: 0, berries: 0, tea: 0, cookies: 0 },
    recipe: { lemons: 5, sugar: 4, ice: 4, price: 0.9, on: true },
    drinks: { pink: { ...DRINK_DEFAULTS.pink }, tea: { ...DRINK_DEFAULTS.tea } },
    cookies: { ...COOKIE_DEFAULTS },
    owned: { corner: true },
    stands: { corner: { open: true, helpers: 0, level: 0, price: null } },
    here: 'corner',
    equip: {},
    stats: { cups: 0, revenue: 0, bestDay: 0, bestCups: 0, soldoutStreak: 0, noSoldoutDays: 0, lemonsBought: 0, peakCash: START_CASH, heatwaveBest: 0, stormProfit: false, rivalsBeaten: 0, cookies: 0 },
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
  out.drinks = { pink: { ...DRINK_DEFAULTS.pink, ...((s.drinks && s.drinks.pink) || {}) }, tea: { ...DRINK_DEFAULTS.tea, ...((s.drinks && s.drinks.tea) || {}) } };
  out.cookies = { ...COOKIE_DEFAULTS, ...(s.cookies || {}) };
  out.owned = { ...base.owned, ...(s.owned || {}) };
  out.stands = { ...base.stands, ...(s.stands || {}) };
  out.equip = { ...(s.equip || {}) };
  out.stats = { ...base.stats, ...(s.stats || {}) };
  out.history = Array.isArray(s.history) ? s.history : [];
  out.spent = { supplies: 0, invest: 0, ...(s.spent || {}) };
  out.debt = +s.debt || 0;
  out.rival = s.rival && LOCATIONS[s.rival.key] ? s.rival : null;
  for (const k of Object.keys(out.stands)) out.stands[k] = { open: false, helpers: 0, level: 0, price: null, ...out.stands[k] };
  for (const st of Object.values(out.stands)) if (Array.isArray(st.crew)) st.crew = st.crew.filter((c) => c && typeof c === 'object').map((c) => ({ name: String(c.name || 'Helper').slice(0, 20), trait: TRAITS[c.trait] ? c.trait : 'steady' }));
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

export function costPerCup(state, prices, recipe = state.recipe, d = 'classic') {
  const cpp = cupsPerPitcher(state);
  let c = recipe.ice * prices.ice + prices.cups;
  for (const k of DRINKS[d].ings) c += (recipe[k] || 0) * prices[k] / cpp;
  return c;
}
export const drinkCost = (state, prices, d) => costPerCup(state, prices, recipeOf(state, d), d);
// cups you could make right now from one shared inventory: pitchers are made in turn across the menu
// (like a real day, where every drink draws on the same lemons and sugar), then each cup takes a cup and its ice.
// Returns { cups, short } where short is the supply that runs out first.
export function makeableInfo(state) {
  const cpp = cupsPerPitcher(state), m = menu(state);
  const inv = { ...state.inv };
  const pool = []; // ice per cup for each cup poured
  let made = true, short = null;
  while (made && pool.length < 100000) {
    made = false;
    for (const d of m) {
      const rc = recipeOf(state, d);
      const lack = DRINKS[d].ings.find((k) => inv[k] < rc[k]);
      if (lack) { short = short || lack; continue; }
      DRINKS[d].ings.forEach((k) => (inv[k] -= rc[k]));
      for (let i = 0; i < cpp; i++) pool.push(rc.ice);
      made = true;
    }
  }
  // pour in the order pitchers were made, round-robin, until cups or ice run out
  let cups = 0;
  for (const ice of pool) {
    if (inv.cups <= 0) { short = 'cups'; break; }
    if (inv.ice < ice) { short = 'ice'; break; }
    inv.cups--; inv.ice -= ice; cups++;
  }
  return { cups, short: short || 'lemons' };
}
export function makeableCups(state) { return makeableInfo(state).cups; }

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
    if (opened) { rent += LOCATIONS[k].rent; for (const h of crewAt(state, k)) wages += (TRAITS[h.trait] || TRAITS.steady).wage; }
  }
  rent = Math.round(rent * growth(state));
  return { rent, wages, total: rent + wages };
}
export function serveRate(state, key) {
  const st = state.stands[key];
  // you serve 16 an hour; a helper running a stand alone gets +5 for having the counter to themselves
  let r = key === state.here ? 16 : 5;
  for (const h of crewAt(state, key)) r += (TRAITS[h.trait] || TRAITS.steady).speed;
  if (key !== state.here && !st.helpers) r = 16;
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
  return m * cityTraffic(info.city, key);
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
  fruity:  { text: 'Too much strawberry', emoji: '🫠' },
  bland:   { text: 'Where\'s the strawberry?', emoji: '🤔' },
  bitter:  { text: 'Too bitter', emoji: '😬' },
  plain:   { text: 'Needs sugar', emoji: '😑' },
};
const TASTE_FLAWS = ['sour', 'sweet', 'watery', 'strong', 'warm', 'icy', 'fruity', 'bland', 'bitter', 'plain'];
export const isTasteFlaw = (k) => TASTE_FLAWS.includes(k);

function tasteFor(d, rc, iceUsed, temp, r) {
  if (d === 'classic') return tasteOf(rc, iceUsed, temp, r);
  const pI = temp / 20 + gauss(r) * 0.6;
  const dI = (iceUsed - pI) / 2.4;
  let dims;
  if (d === 'pink') {
    const ratio = rc.lemons / Math.max(0.5, rc.sugar);
    const dS = (ratio - (0.85 + gauss(r) * 0.15)) / 0.4, dL = (rc.lemons - (4.2 + gauss(r) * 0.7)) / 2, dB = (rc.berries - (4 + gauss(r) * 0.8)) / 2;
    dims = [[dS, 0.45, 'sour', 'sweet'], [dL, 0.3, 'strong', 'watery'], [dB, 0.35, 'fruity', 'bland'], [dI, 0.32, 'icy', 'warm']];
  } else {
    const dT = (rc.tea - (4 + gauss(r) * 0.7)) / 2, dS = (rc.sugar - (3 + gauss(r) * 0.8)) / 2.2;
    dims = [[dT, 0.4, 'bitter', 'watery'], [dS, 0.4, 'sweet', 'plain'], [dI, 0.32, 'icy', 'warm']];
  }
  const pen = dims.reduce((a, [v, w]) => a + v * v * w, 0);
  const worst = dims.map(([v, w, hi, lo]) => [Math.abs(v) * Math.sqrt(w), v > 0 ? hi : lo]).sort((a, b) => b[0] - a[0])[0];
  return { taste: clamp(1 - pen, 0, 1), flaw: worst[1] };
}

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

// A finished season stays continuable until its score is recorded, so leaving on the last day loses nothing.
export function canContinue(state) { return !!state && (!state.over || !state.scored); }

// Run the whole day. Mutates state and returns {events, summary}.
export function runDay(state) {
  const info = today(state);
  const r = mulberry(state.seed * 7 + state.day * 7919 + 17);
  const { weather, temp } = info.actual;
  const heat = heatOf(temp);
  const stands = openStands(state);
  const recipe = { ...state.recipe };
  const menuList = menu(state);
  const recipes = {}; menuList.forEach((d) => (recipes[d] = { ...recipeOf(state, d) }));
  const prices = {}; stands.forEach((k) => (prices[k] = priceAt(state, k)));
  const dPrices = {}; stands.forEach((k) => { dPrices[k] = {}; menuList.forEach((d) => (dPrices[k][d] = drinkPriceAt(state, k, d))); });
  const pitchers = {}; menuList.forEach((d) => (pitchers[d] = 0));
  const snacks = cookiesOn(state);
  const cPrices = {}; if (snacks) stands.forEach((k) => (cPrices[k] = cookiePriceAt(state, k)));
  const cookies = { sold: 0, revenue: 0, missed: 0, stale: 0 };
  const perDrink = {}; menuList.forEach((d) => (perDrink[d] = { cups: 0, revenue: 0 }));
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
      people.push({ key, t, wealth: L.wealth * cityWealth(info.city) });
    }
  }
  people.sort((a, b) => a.t - b.t);

  const inv = state.inv;
  const served = {}; stands.forEach((k) => (served[k] = new Array(HOURS).fill(0)));
  const events = [];
  const tally = {}; Object.keys(REASONS).forEach((k) => (tally[k] = 0));
  const perStand = {}; stands.forEach((k) => (perStand[k] = { cups: 0, revenue: 0, people: 0 }));
  let satSum = 0, buyers = 0, stoppers = 0, cupsSold = 0, revenue = 0;
  const shade = state.equip.umbrella && (weather === 'sunny' || weather === 'partly') ? 1.15 : 1;
  const repBoost = 0.85 + state.rep / 330;
  const mods = {}; stands.forEach((k) => (mods[k] = standMods(state, k)));

  let rivalCups = 0, soldOutAt = null;
  const rivalBefore = state.rival ? { ...state.rival } : null;
  for (const p of people) {
    perStand[p.key].people++;
    // each passerby has a favorite drink; finding it on the menu makes them likelier to stop and pay
    const wts = drinkWeights(p.key, temp);
    let roll = r() * (wts.classic + wts.pink + wts.tea), fav = 'classic';
    for (const d of DRINK_KEYS) { if (roll < wts[d]) { fav = d; break; } roll -= wts[d]; }
    const drink = drinkServed(menuList, fav);
    const fit = drinkFit(fav, drink);
    const thirst = r();
    const h = heatAt(p.key, heat);
    const jar = snacks && inv.cookies > 0 ? 1 + 0.15 * (1 - Math.min(1, h)) : 1;
    const stopP = clamp((0.18 + 0.55 * thirst * (0.4 + h) + state.rep / 500) * wx(p.key, weather).stop * (LOCATIONS[p.key].indoor ? 1 : shade) * fit.stop * jar * mods[p.key].stop, 0.04, 0.95);
    if (r() > stopP) { events.push({ t: p.t, key: p.key, kind: 'pass' }); continue; }
    stoppers++;
    const price = dPrices[p.key][drink];
    const wtp = p.wealth * (0.6 + 0.75 * h) * repBoost * fit.wtp * mods[p.key].wtp * Math.exp(gauss(r) * 0.22) * (info.event === 'heatwave' ? 1.1 : 1);
    let reason, cookie = false;
    const rv = state.rival && state.rival.key === p.key ? state.rival : null;
    if (rv && r() < rivalPull(state, price)) { reason = 'rival'; rivalCups++; }
    else if (price > wtp) reason = 'pricey';
    else {
      const hr = Math.min(HOURS - 1, Math.floor(p.t * HOURS));
      if (served[p.key][hr] >= serveRate(state, p.key)) reason = 'line';
      else {
        const rc = recipes[drink];
        if (pitchers[drink] <= 0 && DRINKS[drink].ings.every((k) => inv[k] >= rc[k])) {
          DRINKS[drink].ings.forEach((k) => (inv[k] -= rc[k])); pitchers[drink] = cpp;
        }
        if (pitchers[drink] <= 0 || inv.cups <= 0) reason = 'soldout';
        else {
          const iceUsed = Math.min(rc.ice, inv.ice);
          inv.ice -= iceUsed; inv.cups--; pitchers[drink]--;
          perDrink[drink].cups++; perDrink[drink].revenue += price;
          served[p.key][hr]++;
          cupsSold++; revenue += price; perStand[p.key].cups++; perStand[p.key].revenue += price;
          const { taste, flaw } = tasteFor(drink, rc, iceUsed, temp, r);
          const fair = clamp(1 - price / wtp, 0, 1);
          const sat = clamp(taste * 0.85 + fair * 0.3, 0, 1);
          satSum += sat; buyers++;
          reason = sat >= 0.8 ? 'yum' : sat >= 0.62 ? 'good' : taste >= 0.6 ? 'ok' : flaw;
          // a cookie on the side?
          if (snacks && r() < cookieAppetite(p.t, h, info, p.key) * mods[p.key].cookie) {
            const cp = cPrices[p.key];
            if (cp <= cookieWtpMed(p.wealth, state.rep) * mods[p.key].wtp * Math.exp(gauss(r) * 0.25)) {
              if (inv.cookies > 0) {
                inv.cookies--; cookies.sold++; cookies.revenue += cp; revenue += cp; perStand[p.key].revenue += cp; cookie = true;
              } else cookies.missed++;
            }
          }
        }
      }
    }
    tally[reason]++;
    if (reason === 'soldout' && soldOutAt == null) soldOutAt = p.t;
    const paid = !['pricey', 'line', 'soldout', 'rival'].includes(reason);
    events.push({ t: p.t, key: p.key, kind: REASONS[reason].good ? 'buy' : 'no', reason, paid, price, drink, cookie });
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
  const berriesSpoiled = Math.floor(inv.berries * (state.equip.fridge ? 0.1 : 0.25));
  inv.berries -= berriesSpoiled;
  if (state.equip.icemaker) inv.ice += 400;
  cookies.stale = Math.floor(inv.cookies * COOKIE.stale);
  inv.cookies -= cookies.stale;
  cookies.revenue = round2(cookies.revenue);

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
    city: info.city, stands, perStand, cups: cupsSold, revenue, supplies, repaid, debt: state.debt, rent: costs.rent, wages: costs.wages, profit,
    people: people.length, stoppers, tally, rep: state.rep, repDelta: Math.round((state.rep - prevRep) * 10) / 10,
    melted, spoiled, berriesSpoiled, cookies: snacks ? cookies : null, cookiePrices: cPrices, menu: menuList, perDrink, avgSat: Math.round(avgSat * 100), price: recipe.price, prices, recipe,
    used: { lemons: startInv.lemons - inv.lemons - spoiled, sugar: startInv.sugar - inv.sugar },
  };

  // stats
  const st = state.stats;
  st.cups += cupsSold; st.cookies = (st.cookies || 0) + cookies.sold; st.revenue = round2(st.revenue + revenue);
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
  const d = menu(state)[0], r = recipeOf(state, d), need = { ice: r.ice, cups: 1 };
  DRINKS[d].ings.forEach((k) => (need[k] = r[k]));
  let c = 0;
  for (const k of Object.keys(need)) if (state.inv[k] < need[k]) c += packPrice(info.prices, k, 0);
  return round2(c);
}
export const TARGETS = { bronze: 1200, silver: 2400, gold: 5000 };
export function medalFor(cash) {
  return cash >= TARGETS.gold ? 'gold' : cash >= TARGETS.silver ? 'silver' : cash >= TARGETS.bronze ? 'bronze' : null;
}

// Rough demand estimate for one-tap "stock up" and bots.
// expected cups at one stand today, split by drink
export function estimateStandMix(state, key, info = today(state)) {
  const f = shownForecast(state, info);
  const h = heatAt(key, heatOf(f.temp));
  const n = expectedTraffic(state, key, f.weather, f.temp, info);
  const md = standMods(state, key);
  const stop0 = clamp((0.18 + 0.55 * 0.5 * (0.4 + h) + state.rep / 500) * wx(key, f.weather).stop * md.stop, 0.04, 0.95);
  const wtpMed = LOCATIONS[key].wealth * cityWealth(info.city) * (0.6 + 0.75 * h) * (0.85 + state.rep / 330) * md.wtp;
  const m = menu(state), wts = drinkWeights(key, f.temp);
  const wsum = wts.classic + wts.pink + wts.tea;
  const mix = {}; m.forEach((d) => (mix[d] = 0));
  let total = 0;
  for (const fav of DRINK_KEYS) {
    const d = drinkServed(m, fav), fit = drinkFit(fav, d);
    const price = drinkPriceAt(state, key, d);
    // share of stoppers whose willingness beats the price (lognormal, sigma .22)
    let accept = 1 - normCdf(Math.log(price / (wtpMed * fit.wtp)) / 0.22);
    if (state.rival && state.rival.key === key) accept *= 1 - rivalPull(state, price);
    const c = n * (wts[fav] / wsum) * Math.min(0.95, stop0 * fit.stop) * accept;
    mix[d] += c; total += c;
  }
  const cap = serveRate(state, key) * HOURS * 0.8;
  if (total > cap) { const k = cap / total; for (const d in mix) mix[d] *= k; total = cap; }
  return { total, mix };
}
export function estimateStand(state, key, info = today(state)) { return estimateStandMix(state, key, info).total; }
export function estimateCups(state, info = today(state)) {
  let total = 0;
  for (const key of openStands(state)) total += estimateStand(state, key, info);
  return Math.round(total);
}
function normCdf(z) { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }

// cookies you'd expect to sell alongside N cups (averaged over today's open stands)
export function expectedCookies(state, cups, info = today(state)) {
  if (!cookiesOn(state) || cups <= 0) return 0;
  const f = shownForecast(state, info);
  const ks = openStands(state);
  if (!ks.length) return 0;
  let w = 0, rate = 0;
  for (const key of ks) {
    const e = estimateStand(state, key, info) + 1e-6;
    const h = heatAt(key, heatOf(f.temp));
    const md = standMods(state, key);
    const accept = 1 - normCdf(Math.log(cookiePriceAt(state, key) / (cookieWtpMed(LOCATIONS[key].wealth * cityWealth(info.city), state.rep) * md.wtp)) / 0.25);
    rate += e * cookieAppetite(0.5, h, info, key) * 0.85 * md.cookie * accept; w += e;
  }
  return Math.ceil(cups * rate / w);
}

// Buy enough for N cups with the cheapest pack mix (greedy: big packs first while they fit, else smallest).
export function stockFor(state, cups, info = today(state)) {
  const cpp = cupsPerPitcher(state);
  // split the cups across the menu the way today's customers are expected to order
  const mix = {}; let tot = 0;
  for (const key of openStands(state)) { const e = estimateStandMix(state, key, info); for (const d in e.mix) { mix[d] = (mix[d] || 0) + e.mix[d]; tot += e.mix[d]; } }
  const m = menu(state);
  const need = { ice: 0, cups };
  for (const d of m) {
    const share = tot > 0 ? (mix[d] || 0) / tot : 1 / m.length;
    const dc = Math.ceil(cups * share);
    if (dc <= 0) continue;
    const rc = recipeOf(state, d);
    for (const k of DRINKS[d].ings) need[k] = (need[k] || 0) + Math.ceil(dc / cpp) * rc[k];
    need.ice += dc * rc.ice;
  }
  if (cookiesOn(state)) need.cookies = expectedCookies(state, cups, info);
  const bought = [];
  for (const k of SUPPLY_KEYS) {
    if (!need[k]) continue;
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

// The price that earns the most today, from the same forecast estimate that "Stock up" uses.
// tools/pricecheck.mjs checks it against real days: within 10 cents of the best real price at every spot and
// weather, and a season priced this way beats one priced 5-15% higher or lower. At that price about 1 in 5
// people who stop still say "Too pricey", so a "Too pricey" count on its own is not a reason to change.
function standProfit(state, key, info) {
  const e = estimateStandMix(state, key, info);
  let v = 0;
  for (const d in e.mix) v += e.mix[d] * (drinkPriceAt(state, key, d) - drinkCost(state, info.prices, d));
  return v;
}
export const PRICE_SLACK = 0.1; // inside this, profit is within about 5% of the best
export function priceAdvice(state, info = today(state)) {
  const open = openStands(state);
  if (!open.length) return null;
  const groups = [];
  const shared = open.filter((k) => state.stands[k].price == null);
  if (shared.length) groups.push({ keys: shared, where: 'recipe', get: () => state.recipe.price, set: (v) => { state.recipe.price = v; } });
  for (const k of open) if (state.stands[k].price != null) groups.push({ keys: [k], where: 'stand', get: () => state.stands[k].price, set: (v) => { state.stands[k].price = v; } });
  let pick = null;
  for (const g of groups) {
    const cur = g.get();
    const value = () => g.keys.reduce((a, k) => a + standProfit(state, k, info), 0);
    const curV = value();
    let best = cur, bestV = curV;
    for (let c = 40; c <= 600; c += 5) { g.set(c / 100); const v = value(); if (v > bestV + 1e-9) { bestV = v; best = c / 100; } }
    g.set(cur);
    const a = { keys: g.keys, where: g.where, cur, best, gain: bestV - curV };
    if (!pick || a.gain > pick.gain) pick = a;
  }
  pick.off = Math.abs(pick.cur - pick.best) > PRICE_SLACK + 1e-9 && pick.gain >= 1;
  return pick;
}
export function priceTip(state, info = today(state)) {
  const a = priceAdvice(state, info);
  if (!a) return '';
  const f = shownForecast(state, info);
  const where = a.keys.length > 1 ? 'your stands' : `the ${LOCATIONS[a.keys[0]].name}`;
  const tab = a.where === 'recipe' ? 'Recipe tab' : 'Stands tab';
  const m = (v) => '$' + v.toFixed(2);
  if (!a.off) return `Your price (${m(a.cur)}) suits today's forecast at ${where}.`;
  return `For today's forecast (${WEATHER[f.weather].name.toLowerCase()}, ${f.temp}°F), about ${m(a.best)} earns the most at ${where}; you're charging ${m(a.cur)}. ${a.best > a.cur ? 'Raise' : 'Lower'} it on the ${tab}.`;
}
const PRICEY_NORMAL = 'Some "Too pricey" is normal at a good price: about 1 in 5 people who stop.';

// Short morning tip that reacts to the last day. Price advice always comes from today's forecast.
export function tipFor(state) {
  const R = state.lastResult;
  const pt = priceTip(state), off = priceAdvice(state)?.off;
  const withPrice = (txt) => (off ? `${txt} ${pt}` : txt);
  if (!R) return `Tap "Stock up" to buy about the right supplies for today, then open the stand. The recipe starts out balanced. ${pt} ${PRICEY_NORMAL}`;
  const t = R.tally;
  // taste complaints come in opposite pairs, and every customer's taste differs a little. Only a lopsided
  // pair is worth acting on; an even split means the recipe sits in the middle where it should.
  const OPP = { sour: 'sweet', sweet: 'sour', strong: 'watery', watery: 'strong', icy: 'warm', warm: 'icy', fruity: 'bland', bland: 'fruity', bitter: 'watery', plain: 'sweet' };
  const bought = Math.max(1, R.cups);
  const stopped = Math.max(1, Object.values(t).reduce((x, y) => x + y, 0));
  let mixed = false;
  const real = Object.entries(t).filter(([k, v]) => {
    if (REASONS[k].good) return false;
    // "Too pricey" is handled by the forecast price advice, not by counting complaints
    if (k === 'pricey') return false;
    if (!isTasteFlaw(k)) return true;
    const opp = t[OPP[k]] || 0;
    const counts = v >= 5 && v >= bought * 0.2 && v >= 2 * opp;
    if (!counts && v >= 3) mixed = true;
    return counts;
  });
  // a long line only deserves a helper when the customers it lost would pay that helper's wage
  let lineNote = '';
  const lineAt = real.findIndex(([k]) => k === 'line');
  if (lineAt >= 0) {
    const base = {}; for (const k of SUPPLY_KEYS) base[k] = SUPPLIES[k].base;
    const margin = Math.max(0, R.revenue / bought - costPerCup(state, base));
    const worth = t.line * margin, wage = TRAITS.steady.wage;
    if (worth < wage) {
      real.splice(lineAt, 1);
      if (t.line >= 3) lineNote =`${t.line} ${t.line === 1 ? 'person' : 'people'} gave up on the line, worth about $${worth.toFixed(2)}. A helper costs $${wage}/day, so one wouldn't pay for itself yet; keep an eye on it on busy days.`;
    }
  }
  const worst = real.sort((a, b) => b[1] - a[1])[0];
  if ((!worst || worst[1] < 3) && lineNote) return withPrice(lineNote);
  if (!worst || worst[1] < 3) {
    if (off) return pt;
    if (mixed) return 'A few taste complaints both ways (like "too sour" and "too sweet") are normal: everyone\'s taste is a little different. Your recipe is close; keep it.';
    // a newcomer sitting on cash: point at the next way to grow
    const next = LOCATION_KEYS.find((k) => !state.owned[k]);
    if (next && state.owned && state.cash >= LOCATIONS[next].cost + 80 && (state.mode !== 'season' || state.day <= SEASON_DAYS - 6)) return `You have enough for the ${LOCATIONS[next].name} (${'$' + LOCATIONS[next].cost}). A second stand with a helper is how a season reaches a medal: see the Stands tab.`;
    return `${pt} ${t.pricey >= stopped * 0.12 ? PRICEY_NORMAL : 'Hot days and a good reputation raise the best price; cool or rainy days lower it.'}`;
  }
  const map = {
    soldout: 'You sold out! Buy more supplies (check lemons, sugar, cups and ice).',
    line: `The line was too long: ${t.line} people gave up. A helper (Stands tab) or a Second Tap serves people faster.`,
    fruity: 'Too much strawberry: use fewer strawberries in the pink lemonade.',
    bland: '"Where\'s the strawberry?": add strawberries to the pink lemonade.',
    bitter: 'Too bitter: fewer tea bags or a little more sugar in the iced tea.',
    plain: 'Iced tea needs sugar: add a scoop or two.',
    rival: `${t.rival} customers went to the rival. Outsell them on more days to drive them off; a better reputation pulls people back too.`,
    sour: 'Too sour: add sugar or use fewer lemons.',
    sweet: 'Too sweet: use less sugar or more lemons.',
    watery: 'Watery: use more lemons per pitcher (and keep sugar in step).',
    strong: 'Too strong: use fewer lemons (and a little less sugar).',
    warm: 'Warm drinks: add more ice per cup, especially on hot days.',
    icy: 'Too icy: use less ice per cup on cool days.',
  };
  return withPrice(map[worst[0]] || '');
}

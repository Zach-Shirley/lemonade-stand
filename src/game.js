import {
  newGame, migrate, canContinue, today, shownForecast, buy, buyLocation, buyEquip, packPrice, runDay, dayInfo,
  SUPPLIES, SUPPLY_KEYS, LOCATIONS, LOCATION_KEYS, EQUIPMENT, EQUIP_KEYS, WEATHER, EVENTS, REASONS,
  growth, costPerCup, cupsPerPitcher, estimateStand, estimateStandMix, DRINKS, DRINK_KEYS, recipeOf, drinkOwned, menu, buyDrink, CITY_EVENTS, cityAhead, TRAITS, crewAt, applicants, hire, letGo, MAX_HELPERS, COOKIE, buyCookies, cookiesOn, cookiePriceAt, expectedCookies, drinkCost, drinkPriceAt, makeableCups, makeableInfo, openStands, dailyCosts, estimateCups, stockFor, expectedTraffic, serveRate,
  STAND_LEVELS, MAX_LEVEL, upgradeCost, buyUpgrade, priceAt,
  takeLoan, worth, starterCost, LOAN,
  HELPER_WAGE, SEASON_DAYS, TARGETS, medalFor, tipFor, priceAdvice, OPEN_HOUR, HOURS, round2,
} from './sim.js';
import { growthCards, buyGrowth } from './grow.js';
import { ACHIEVEMENTS } from './achievements.js';
import { createScene, drawTitleArt } from './scene.js';
import { sfx, setMuted, isMuted } from './audio.js';

const ID = 'lemonade-stand';
const SAVE_KEY = ID + ':save';
const META_KEY = ID + ':meta';
const $ = (s) => document.querySelector(s);
const screen = $('#screen'), modal = $('#modal'), hud = $('#hud');

// ---------- formatting ----------
export function money(v, cents) {
  const neg = v < 0; v = Math.abs(v);
  let s;
  if (v >= 1e12) s = (v / 1e12).toFixed(2) + 'T';
  else if (v >= 1e9) s = (v / 1e9).toFixed(2) + 'B';
  else if (v >= 1e6) s = (v / 1e6).toFixed(2) + 'M';
  else if (v >= 10000) s = Math.round(v).toLocaleString('en-US');
  else if (v >= 1000 && !cents) s = Math.round(v).toLocaleString('en-US');
  else s = !cents && Math.abs(v - Math.round(v)) < 0.005 ? String(Math.round(v)) : v.toFixed(2);
  return (neg ? '-$' : '$') + s;
}
const num = (v) => (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 10000 ? Math.round(v / 1000) + 'k' : Math.round(v).toLocaleString('en-US'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- persistence ----------
let state = null;
let meta = loadMeta();
function loadMeta() {
  let m = null;
  try { m = JSON.parse(localStorage.getItem(META_KEY)); } catch { m = null; }
  m = m && typeof m === 'object' ? m : {};
  return {
    v: 1, muted: false, ach: {}, scores: { season: [], endless: [] }, lifetimeCups: 0, seasons: 0, seenIntro: false, speed: 1,
    ...m, scores: { season: [], endless: [], ...(m.scores || {}) }, ach: { ...(m.ach || {}) },
  };
}
function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {} }
function loadState() {
  try { return migrate(JSON.parse(localStorage.getItem(SAVE_KEY))); } catch { return null; }
}
function save() { if (state) try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {} }

setMuted(meta.muted);

// ---------- HUD ----------
function stars(rep) {
  const n = rep / 20; let s = '';
  for (let i = 1; i <= 5; i++) s += n >= i - 0.25 ? '★' : n >= i - 0.75 ? '⯪' : '☆';
  return s;
}
function updateHud() {
  if (!state) { hud.hidden = true; return; }
  hud.hidden = false;
  $('#hudDay').textContent = state.mode === 'season' ? `Day ${Math.min(state.day, SEASON_DAYS)} / ${SEASON_DAYS}` : `Day ${state.day} · Endless`;
  $('#hudRep').textContent = stars(state.rep) + ' ' + Math.round(state.rep);
  $('#hudCash').textContent = money(state.cash, true);
  $('#btnMute').textContent = isMuted() ? '🔇' : '🔊';
  $('#btnMute').setAttribute('aria-label', isMuted() ? 'Unmute' : 'Mute');
}
$('#btnMute').onclick = () => { meta.muted = !isMuted(); setMuted(meta.muted); saveMeta(); updateHud(); if (!meta.muted) sfx.click(); };
$('#btnPause').onclick = () => openMenu();

// "Stock up" buys this much over the forecast: running out costs more than a few spoiled lemons
const STOCK_MARGIN = 1.25;
const pl = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
// toasts sit above the go-bar normally, and over the HUD while a sheet is open, so they never cover a sheet
new MutationObserver(() => $('#toast').classList.toggle('over', !modal.hidden)).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), ms);
}

// ---------- achievements ----------
function checkAchievements(summary) {
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (meta.ach[a.id]) continue;
    let ok = false;
    try { ok = a.test(state, summary, meta); } catch { ok = false; }
    if (ok) { meta.ach[a.id] = Date.now(); got.push(a); }
  }
  if (got.length) {
    saveMeta();
    got.forEach((a, i) => setTimeout(() => { toast(`🏆 ${a.name}: ${a.desc}`); sfx.achieve(); }, 400 + i * 2800));
  }
}

// ---------- title ----------
let titleRaf = 0;
function renderTitle() {
  stopLoops();
  state = loadState();
  hud.hidden = true;
  const has = canContinue(state);
  const best = meta.scores.season[0];
  screen.innerHTML = `
    <div class="title">
      <canvas id="titleArt" width="220" height="170"></canvas>
      <h1>Lemonade <br>Stand</h1>
      <p class="tag">Read the forecast. Mix the perfect cup. Grow from one corner stand to the stadium gate.</p>
      <div class="btns">
        ${has ? `<button class="btn primary" id="tContinue">▶ Continue (${state.mode === 'season' ? 'Day ' + Math.min(state.day, SEASON_DAYS) + ' of ' + SEASON_DAYS : 'Endless day ' + state.day})</button>` : `<button class="btn primary" id="tPlay">▶ Play a season</button>`}
        ${has ? `<button class="btn" id="tPlay">New 30-day season</button>` : ''}
        <button class="btn" id="tEndless">♾ Endless summer</button>
        <div class="small-row">
          <button class="btn sm ghost" id="tScores">🏅 Scores</button>
          <button class="btn sm ghost" id="tAch">🏆 ${Object.keys(meta.ach).length}/${ACHIEVEMENTS.length}</button>
          <button class="btn sm ghost" id="tHelp">❓ How</button>
        </div>
      </div>
      <div class="best">${best ? `Best season: ${money(best.cash)} ${medalEmoji(best.medal)}` : `Season goal: ${money(TARGETS.bronze)} for bronze`}</div>
    </div>`;
  const cv = $('#titleArt');
  const sc = drawTitleArt(cv);
  let last = performance.now(), acc = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; acc += dt;
    if (acc > 0.9) { acc = 0; const r = Math.random(); sc.spawn({ kind: r < 0.5 ? 'pass' : 'buy', reason: r < 0.5 ? null : ['yum', 'good', 'yum'][(Math.random() * 3) | 0], paid: r >= 0.5 }); }
    sc.update(dt); sc.draw(0.4);
    titleRaf = requestAnimationFrame(loop);
  };
  titleRaf = requestAnimationFrame(loop);
  const start = (mode) => {
    if (has && !confirmReplace()) return;
    state = newGame(mode); save(); sfx.open(); tab = 'supplies'; renderMorning();
  };
  if ($('#tContinue')) $('#tContinue').onclick = () => { sfx.click(); state.lastResult && state.pendingResults ? showResults(state.lastResult) : renderMorning(); };
  $('#tPlay').onclick = () => start('season');
  $('#tEndless').onclick = () => start('endless');
  $('#tScores').onclick = () => openScores();
  $('#tAch').onclick = () => openAchievements();
  $('#tHelp').onclick = () => openHelp();
}
function confirmReplace() { return window.confirm('Start over? Your current run will be replaced.'); }
const medalEmoji = (m) => ({ gold: '🥇', silver: '🥈', bronze: '🥉' }[m] || '');

function leftoverText() {
  const m = makeableInfo(state);
  if (m.short === 'ice' && state.inv.ice < 20) {
    const withIce = makeableInfo({ ...state, inv: { ...state.inv, ice: 1e6 } }).cups;
    if (withIce > m.cups) return `the ice melted overnight; with fresh ice that's about ${pl(withIce, 'cup')}`;
  }
  return `enough for about ${pl(m.cups, 'cup')}`;
}
function cityText(c, ahead) {
  const E = CITY_EVENTS[c.key];
  const where = c.spot ? ` at the ${LOCATIONS[c.spot].name}${state.owned[c.spot] ? '' : " (you don't own it)"}` : '';
  return `${E.icon} ${E.name}${where}${ahead ? `, ${E.len} days` : `, day ${c.dayOf} of ${E.len}`}. ${E.desc}`;
}

// ---------- morning ----------
let tab = 'supplies';
function renderMorning() {
  stopLoops();
  if (state.over) return showSeasonEnd();
  updateHud();
  const info = today(state);
  const f = shownForecast(state, info);
  const W = WEATHER[f.weather];
  const cls = f.temp >= 95 ? 'hot' : f.weather === 'rain' || f.weather === 'storm' ? 'wet' : '';
  const est = estimateCups(state, info);
  const ev = info.event ? EVENTS[info.event] : null;
  const firstDay = state.day === 1 && !state.history.length;
  screen.innerHTML = `
    <div class="morning on-${tab}"><div class="plan">
      <div class="forecast ${cls}">
        <div class="fc-icon">${W.icon}</div>
        <div class="fc-main">
          <div class="fc-temp">${f.temp}°F · ${W.name}</div>
          <div class="fc-sub">${state.equip.radio ? 'Weather radio: exact forecast' : 'Forecast (can change a little)'}</div>
          ${ev ? `<div class="fc-event">${ev.icon} ${ev.name}: ${ev.desc}</div>` : ''}
          ${info.gameday && state.owned.stadium ? `<div class="fc-event">🏟️ Game day at the stadium</div>` : ''}
          ${info.city ? `<div class="fc-event city">${cityText(info.city)}</div>` : ''}
        </div>
        <div class="fc-expect">Expect<b id="fcExpect">~${est}</b>cups</div>
      </div>
      ${state.rival ? `<div class="tip rival">⚔️ <b>${esc(state.rival.name)}</b> is selling at your ${LOCATIONS[state.rival.key].name} for ${money(state.rival.price, true)} (reputation ${state.rival.rep}). Outsell them ${state.rival.hp} more day${state.rival.hp === 1 ? '' : 's'} to drive them off and win loyal customers there. Their lease runs ${state.rival.days} more day${state.rival.days === 1 ? '' : 's'}.</div>` : ''}
      ${(() => { const c = cityAhead(state.seed, state.day); return c ? `<div class="tip city">📅 <b>Coming up in ${c.inDays} day${c.inDays === 1 ? '' : 's'}:</b> ${cityText(c, true)}</div>` : ''; })()}
      <div id="dayTips"></div>
      <div class="tip" id="mainTip">💡 ${esc(tipFor(state))}</div>
      <div id="grow"></div></div><div class="work">
      <div class="tabs">
        ${tabBtn('supplies', '🛒', 'Supplies')}${tabBtn('recipe', '🍋', 'Recipe')}${tabBtn('stands', '📍', 'Stands')}${tabBtn('shop', '🔧', 'Shop')}
      </div>
      <div class="panel" id="panel"></div>
      <div class="go-bar">
        <div class="go-info" id="goInfo"></div>
        <button class="btn green" id="btnOpen">Open for the day ▶</button>
      </div>
    </div></div>`;
  screen.querySelectorAll('.tab').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; sfx.click(); renderMorning(); }));
  $('#btnOpen').onclick = () => tryOpen();
  renderPanel(info);
  updateGoInfo(info); updateDayTips(info); renderGrow(info);
  if (firstDay && makeable() === 0) $('#stockBtn')?.classList.add('coach');
}
function tabBtn(id, icon, label) {
  return `<button class="tab ${tab === id ? 'on' : ''}" data-tab="${id}"><span class="ti">${icon}</span>${label}</button>`;
}

function makeable(s = state) { return makeableCups(s); }
function limiting() { return makeableInfo(state).short; }
function updateGoInfo(info = today(state)) {
  const m = makeable();
  const c = dailyCosts(state);
  const open = openStands(state).length;
  $('#goInfo').innerHTML = `<b>${m} cups</b>ready${c.total ? ` · ${money(c.total)} costs` : ''}${open > 1 ? `<br>${open} stands` : ''}`;
}

function renderPanel(info) {
  const p = $('#panel');
  if (tab === 'supplies') p.innerHTML = suppliesHtml(info);
  else if (tab === 'recipe') p.innerHTML = recipeHtml(info);
  else if (tab === 'stands') p.innerHTML = standsHtml(info);
  else p.innerHTML = shopHtml();
  bindPanel(info);
}
function refresh(info = today(state)) { save(); updateHud(); renderPanel(info); updateGoInfo(info); updateDayTips(info); renderGrow(info); }
// three things to save up for, one tap to buy
function renderGrow(info) {
  const el = $('#grow'); if (!el) return;
  const cards = growthCards(state);
  const goal = state.mode === 'season' && [['🥉', 'Bronze', TARGETS.bronze], ['🥈', 'Silver', TARGETS.silver], ['🥇', 'Gold', TARGETS.gold]].find(([, , v]) => state.cash < v);
  if (!cards.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="grow-h"><b>Save up for</b>${goal ? `<span>${goal[0]} ${goal[1]} at ${money(goal[2])}</span>` : ''}</div>
    <div class="grow">${cards.map((c, i) => {
    const can = state.cash >= c.cost, easy = state.cash - c.cost >= c.keep;
    return `<button class="gcard ${can ? 'can' : ''} ${easy ? 'easy' : ''}" data-grow="${i}" title="${esc(c.words)}">
        <span class="g-ic">${c.icon}</span><b>${c.name}</b>
        <small>${c.gain >= 1 ? `about +${money(c.gain)} a day` : c.words}</small>
        <span class="g-bar"><i style="width:${Math.min(100, Math.max(0, state.cash / c.cost * 100))}%"></i></span>
        <em>${can ? (easy ? `Buy ${money(c.cost)}` : `${money(c.cost)}, tight today`) : `${money(Math.ceil(c.cost - state.cash))} to go`}</em></button>`;
  }).join('')}</div>`;
  el.querySelectorAll('[data-grow]').forEach((b) => (b.onclick = () => {
    const c = cards[+b.dataset.grow];
    if (!buyGrowth(state, c.kind, c.key)) { sfx.error(); toast(`${c.name} costs ${money(c.cost)}. You have ${money(state.cash, true)}.`); return; }
    sfx.achieve();
    toast(c.kind === 'loc' ? `${c.icon} The ${c.name} is open! ${state.stands[c.key].crew[0].name} will run it, at ${money(priceAt(state, c.key), true)} a cup.`
      : c.kind === 'drink' || c.kind === 'cookies' ? `${c.icon} ${c.name} on sale! Tap Stock up to buy what you need.`
      : `${c.icon} ${c.name} is yours!`, 3500);
    refresh(info);
  }));
}
// warnings that change as you plan: stands expected to lose money today
function updateDayTips(info = today(state)) {
  const el = $('#dayTips'); if (!el) return;
  const fc = $('#fcExpect'); if (fc) fc.textContent = '~' + estimateCups(state, info);
  const mt = $('#mainTip'); if (mt) mt.textContent = '💡 ' + tipFor(state);
  // judge each stand at the price the tip recommends, so "close it" never contradicts "raise the price"
  const g = growth(state), losers = [], adv = priceAdvice(state, info);
  for (const k of openStands(state)) {
    const wages = crewAt(state, k).reduce((a, c) => a + TRAITS[c.trait].wage, 0);
    const fixed = Math.round(LOCATIONS[k].rent * g) + wages;
    if (!fixed) continue;
    const st = state.stands[k], useBest = adv && adv.off && adv.keys.includes(k);
    const keepR = state.recipe.price, keepS = st.price;
    if (useBest) adv.where === 'recipe' ? (state.recipe.price = adv.best) : (st.price = adv.best);
    const margin = estimateStand(state, k, info) * (priceAt(state, k) - costPerCup(state, info.prices));
    state.recipe.price = keepR; st.price = keepS;
    if (margin < fixed - 3) losers.push([k, fixed - margin]);
  }
  el.innerHTML = losers.length ? `<div class="tip warn-tip">☔ <b>Slow day ahead.</b> ${losers.map(([k, v]) => `The ${LOCATIONS[k].name} is likely to lose about ${money(v)}`).join('; ')}. Rent and wages are paid only at open stands, so you can close ${losers.length > 1 ? 'them' : 'it'} for today in the Stands tab.</div>` : '';
}

function suppliesHtml(info) {
  const prev = state.day > 1 ? dayInfo(state.seed, state.day - 1).prices : info.prices;
  const est = estimateCups(state, info);
  const target = Math.max(10, Math.round(est * STOCK_MARGIN));
  const m = makeable();
  let h = `<div class="row-card stockup-card">
    <div class="stockup"><button class="btn primary" id="stockBtn">🛒 Stock up for ${target} cups</button></div>
    ${state.debt > 0 ? `<div class="enough" style="margin-top:8px;color:var(--orange)">You owe your family ${money(state.debt, true)}. Half of each profitable day pays it back.</div>` : ''}
    <div class="enough" style="margin-top:8px">You can make <b>${m}</b> cups now${m > 0 ? ` (running out of <b>${SUPPLIES[limiting()].name.toLowerCase()}</b> first)` : ''}.</div>
  </div>`;
  for (const k of SUPPLY_KEYS) {
    const S = SUPPLIES[k], pr = info.prices[k], pv = prev[k];
    if (S.drink && !drinkOwned(state, S.drink) && !state.inv[k]) continue;
    if (S.snack && !state.cookies.owned && !state.inv[k]) continue;
    const trend = pr > pv * 1.02 ? '<span class="up">▲</span>' : pr < pv * 0.98 ? '<span class="down">▼</span>' : '';
    h += `<div class="row-card">
      <div class="sup-head"><span class="sup-icon">${S.icon}</span><div><div class="sup-name">${S.name}</div><div class="sup-have">You have ${num(state.inv[k])}</div></div>
      <div class="sup-price">${trend} ${(pr * 100).toFixed(pr < 0.1 ? 1 : 0)}¢ per ${S.unit}${k === 'lemons' && !state.equip.fridge ? '<br>20% spoil overnight' : ''}${k === 'berries' ? `<br>${state.equip.fridge ? '10%' : '25%'} spoil overnight` : ''}${k === 'ice' ? `<br>${state.equip.cooler ? '40%' : 'all'} melts overnight` : ''}${k === 'cookies' ? '<br>30% go stale overnight' : ''}</div></div>
      <div class="packs">${S.packs.map((n, i) => { const c = packPrice(info.prices, k, i); return `<button class="pack" data-buy="${k}:${i}" ${c > state.cash ? 'disabled' : ''}>${n}<small>${money(c, true)}</small></button>`; }).join('')}</div>
    </div>`;
  }
  return h;
}

let recipeDrink = 'classic';
function recipeHtml(info) {
  const f = shownForecast(state, info);
  const d = drinkOwned(state, recipeDrink) ? recipeDrink : recipeDrink;
  const D = DRINKS[d], r = recipeOf(state, d);
  const chips = `<div class="drink-chips">${DRINK_KEYS.map((k) => `<button class="drink-chip ${k === d ? 'on' : ''} ${drinkOwned(state, k) ? '' : 'locked'}" data-drink="${k}">${DRINKS[k].icon} ${DRINKS[k].short}${drinkOwned(state, k) && recipeOf(state, k).on !== false && menu(state).includes(k) ? ' ✓' : ''}</button>`).join('')}<button class="drink-chip ${recipeDrink === 'cookies' ? 'on' : ''} ${state.cookies.owned ? '' : 'locked'}" data-drink="cookies">🍪 Cookies${cookiesOn(state) ? ' ✓' : ''}</button></div>`;
  if (recipeDrink === 'cookies') return chips + cookiesHtml(info);
  if (!drinkOwned(state, d)) {
    return chips + `<div class="row-card"><div class="eq"><div class="eq-icon">${D.icon}</div><div class="eq-main"><b>${D.name}</b><p>${D.desc}</p></div></div>
      <p class="sub" style="margin:10px 0">Every passerby has a favorite drink. People who find theirs on your menu stop more often and pay more for it.</p>
      <button class="btn primary" style="width:100%" data-buydrink="${d}" ${state.cash < D.cost ? 'disabled' : ''}>Add ${D.name} to the menu · ${money(D.cost)}</button></div>`;
  }
  const idealIce = Math.round(f.temp / 20);
  const cost = drinkCost(state, info.prices, d);
  const margin = r.price - cost;
  let mixTot = 0; const mix = {};
  let expProfit = -dailyCosts(state).total;
  for (const k of openStands(state)) {
    const e = estimateStandMix(state, k, info);
    for (const dd in e.mix) { mix[dd] = (mix[dd] || 0) + e.mix[dd]; mixTot += e.mix[dd]; expProfit += e.mix[dd] * (drinkPriceAt(state, k, dd) - drinkCost(state, info.prices, dd)); }
  }
  const expCookies = expectedCookies(state, Math.round(mixTot), info);
  expProfit += expCookies * (state.cookies.price - info.prices.cookies);
  const overrides = openStands(state).some((k) => state.stands[k].price != null);
  const onMenu = menu(state).includes(d);
  let body = '';
  if (d === 'classic' || d === 'pink') {
    const ratio = r.lemons / Math.max(0.5, r.sugar), ideal = d === 'pink' ? 0.85 : 1.2;
    const pos = Math.max(2, Math.min(98, 50 + (ideal - ratio) / 0.9 * 50));
    const strength = r.lemons <= 3 ? 'Weak' : r.lemons >= 7 ? 'Very strong' : r.lemons === 6 ? 'Strong' : r.lemons === 4 ? (d === 'pink' ? 'Just right' : 'Light') : d === 'pink' ? 'A bit strong' : 'Just right';
    body += stepper(d + ':lemons', 'Lemons per pitcher', `Strength: ${strength}`, r.lemons);
    body += stepper(d + ':sugar', 'Sugar per pitcher', d === 'pink' ? 'Pink lemonade fans like it sweeter' : 'Balances the sour', r.sugar);
    body += `<div class="meter"><i style="left:${pos}%"></i></div><div class="meter-l"><span>Sour</span><span>Balanced</span><span>Sweet</span></div>`;
    if (d === 'pink') body += stepper('pink:berries', 'Strawberries per pitcher', r.berries <= 2 ? 'Barely pink' : r.berries >= 6 ? 'Very fruity' : 'Nice and pink', r.berries);
  } else {
    body += stepper('tea:tea', 'Tea bags per pitcher', r.tea <= 2 ? 'Weak' : r.tea >= 6 ? 'Strong and bitter' : 'Just right', r.tea);
    body += stepper('tea:sugar', 'Sugar per pitcher', r.sugar <= 1 ? 'Unsweetened' : r.sugar >= 5 ? 'Very sweet' : 'Lightly sweet', r.sugar);
  }
  body += stepper(d + ':ice', 'Ice cubes per cup', `For ${f.temp}°F, most people like about ${idealIce}`, r.ice);
  body += stepper(d + ':price', 'Price per cup', d === 'classic' ? (overrides ? 'Default price. Some stands set their own (Stands tab); other drinks scale with it.' : 'Hot days and a good reputation let you charge more') : `People pay a bit ${D.wtp > 1 ? 'more' : 'less'} for ${D.name.toLowerCase()} than for lemonade`, '$' + r.price.toFixed(2));
  return chips + `<div class="row-card">
    ${d !== 'classic' || DRINK_KEYS.some((k) => k !== 'classic' && drinkOwned(state, k)) ? `<div class="loc-ctrl" style="margin:0 0 6px"><button class="toggle ${onMenu ? 'on' : ''}" data-menu="${d}">${onMenu ? '✓ On today\'s menu' : 'Off the menu'}</button></div>` : ''}
    ${body}
  </div>
  <div class="row-card">
    <div class="stat-line"><span>One pitcher makes</span><b>${cupsPerPitcher(state)} cups</b></div>
    <div class="stat-line"><span>Cost per cup (today's prices)</span><b>${money(cost, true)}</b></div>
    <div class="stat-line"><span>Profit per cup</span><b class="${margin >= 0 ? 'pos' : 'neg'}">${money(margin, true)}</b></div>
    <div class="stat-line"><span>Expected sales today</span><b>~${Math.round(mixTot)} cups${Object.keys(mix).length > 1 ? ` (${Object.entries(mix).map(([k, v]) => `${DRINKS[k].icon} ${Math.round(v)}`).join(' ')})` : ''}</b></div>
    ${expCookies ? `<div class="stat-line"><span>Expected cookie sales</span><b>~${expCookies} 🍪</b></div>` : ''}
    <div class="stat-line"><span>Expected profit${expCookies ? ' (drinks + cookies)' : ''}</span><b>~${money(expProfit)}</b></div>
  </div>`;
}
function cookiesHtml(info) {
  const c = state.cookies;
  if (!c.owned) {
    return `<div class="row-card"><div class="eq"><div class="eq-icon">🍪</div><div class="eq-main"><b>Cookies on the side</b><p>A deal with the bakery: sell cookies next to your drinks. Customers who buy a drink often add one, most at lunchtime, on cool days and on busy event days. On cool days a full cookie jar makes a few more people stop.</p></div></div>
      <button class="btn primary" style="width:100%;margin-top:10px" data-buycookies ${state.cash < COOKIE.cost ? 'disabled' : ''}>Start selling cookies · ${money(COOKIE.cost)}</button></div>`;
  }
  const cost = info.prices.cookies;
  const est = expectedCookies(state, estimateCups(state, info), info);
  return `<div class="row-card">
    <div class="loc-ctrl" style="margin:0 0 6px"><button class="toggle ${c.on ? 'on' : ''}" data-cookieon>${c.on ? '✓ Selling cookies today' : 'Not selling cookies'}</button></div>
    ${stepper('cookies:price', 'Price per cookie', 'Most people pay a little less for a cookie than for a lemonade', '$' + c.price.toFixed(2))}
  </div>
  <div class="row-card">
    <div class="stat-line"><span>Bakery price today</span><b>${money(cost, true)} each</b></div>
    <div class="stat-line"><span>Profit per cookie</span><b class="${c.price - cost >= 0 ? 'pos' : 'neg'}">${money(c.price - cost, true)}</b></div>
    <div class="stat-line"><span>Expected cookie sales today</span><b>~${c.on ? est : 0}</b></div>
    <div class="stat-line"><span>In the jar</span><b>${num(state.inv.cookies)}</b></div>
    <p class="sub" style="margin:6px 0 0">Buy cookies in Supplies ("Stock up" includes them). About a third of leftovers go stale overnight.</p>
  </div>`;
}
function stepper(key, label, sub, val) {
  return `<div class="stepper"><div class="st-label"><b>${label}</b><small>${sub}</small></div>
    <div class="st-ctrl"><button class="st-btn" data-step="${key}:-1" aria-label="Less ${label}">−</button><span class="st-val">${val}</span><button class="st-btn" data-step="${key}:1" aria-label="More ${label}">+</button></div></div>`;
}

function standsHtml(info) {
  const f = shownForecast(state, info);
  let h = '';
  for (const k of LOCATION_KEYS) {
    const L = LOCATIONS[k], owned = state.owned[k], st = state.stands[k];
    const traffic = Math.round(expectedTraffic(state, k, f.weather, f.temp, info));
    const hot = (info.event === 'marathon' && k === 'park') || (info.event === 'festival' && k === 'beach') || (info.event === 'parade' && k === 'corner') || (k === 'stadium' && info.gameday) || (L.indoor && (f.weather === 'rain' || f.weather === 'storm'));
    h += `<div class="row-card loc ${owned ? '' : 'locked'}"><div class="loc-icon">${L.icon}</div><div class="loc-main">
      <b>${L.name}</b><p>${L.desc}</p>
      <div class="loc-tags"><span class="tagp">👥 ~${traffic} today</span><span class="tagp">Rent ${money(L.rent)}/day open</span>${L.wealth > 1 ? `<span class="tagp">💰 pays ${Math.round((L.wealth - 1) * 100)}% more</span>` : ''}${hot ? '<span class="tagp hot">🔥 Busy today</span>' : ''}${info.city && info.city.key === 'roadworks' && info.city.spot === k ? '<span class="tagp hot">🚧 Roadworks</span>' : ''}${state.rival && state.rival.key === k ? `<span class="tagp hot">⚔️ Rival at ${money(state.rival.price, true)}</span>` : ''}${owned && st.loyal ? `<span class="tagp">💛 Loyal +${st.loyal * 10}%</span>` : ''}</div>`;
    if (!owned) {
      h += `<div class="loc-ctrl"><button class="btn sm primary" data-loc="${k}" ${state.cash < L.cost ? 'disabled' : ''}>Buy spot ${money(L.cost)}</button></div>`;
    } else {
      const here = state.here === k;
      h += `<div class="loc-ctrl">
        <button class="toggle ${st.open ? 'on' : ''}" data-open="${k}">${st.open ? '✓ Open' : 'Closed'}</button>
        <button class="toggle ${here ? 'here' : ''}" data-here="${k}">${here ? '🧍 You work here' : 'Work here'}</button>
        <div class="sub-row crew"><span style="font-size:13px;color:var(--dim)">Helpers</span>
          ${crewAt(state, k).map((c, i) => `<button class="crew-chip" data-fire="${k}:${i}" title="Let ${esc(c.name)} go">${TRAITS[c.trait].icon} ${esc(c.name)} · ${TRAITS[c.trait].name} <small>${money(TRAITS[c.trait].wage)}</small> ✕</button>`).join('')}
          ${st.helpers < MAX_HELPERS ? `<button class="btn sm" data-hire="${k}">＋ Hire</button>` : ''}
          <span style="font-size:12px;color:var(--dim);width:100%">Serves ${Math.round(serveRate(state, k))} cups/hr here</span></div>
        <div class="sub-row"><span style="font-size:13px;color:var(--dim)">${menu(state).length > 1 ? '🍋 Lemonade price here' : 'Price here'}</span>
          <button class="st-btn sm" data-sprice="${k}:-1">−</button><b>${money(priceAt(state, k), true)}</b><button class="st-btn sm" data-sprice="${k}:1">+</button>
          ${st.price != null ? `<button class="toggle" data-sreset="${k}">↺ Use recipe price</button>` : '<span style="font-size:12px;color:var(--dim)">(recipe price)</span>'}${menu(state).length > 1 && st.price != null ? '<span style="font-size:12px;color:var(--dim);width:100%">Other drinks scale with it.</span>' : ''}</div>
        <div class="sub-row"><span style="font-size:13px">🏗️ ${STAND_LEVELS[st.level || 0]}${st.level ? ` · +${st.level * 15}% people, +${st.level * 20}% speed` : ''}</span>
          ${(st.level || 0) < MAX_LEVEL ? `<button class="btn sm" data-up="${k}" ${state.cash < upgradeCost(k, st.level || 0) ? 'disabled' : ''}>Upgrade to ${STAND_LEVELS[(st.level || 0) + 1]} · ${money(upgradeCost(k, st.level || 0))}</button>` : '<span class="owned-tag">Max level ✓</span>'}</div>
        ${st.open && !here && st.helpers === 0 ? '<div class="warn">⚠ Needs a helper to open (you work somewhere else).</div>' : ''}
      </div>`;
    }
    h += `</div></div>`;
  }
  return h;
}

function shopHtml() {
  return EQUIP_KEYS.map((k) => {
    const E = EQUIPMENT[k], own = state.equip[k];
    return `<div class="row-card eq"><div class="eq-icon">${E.icon}</div><div class="eq-main"><b>${E.name}</b><p>${E.desc}</p></div>
      ${own ? '<span class="owned-tag">Owned ✓</span>' : `<button class="btn sm primary" data-eq="${k}" ${state.cash < E.cost ? 'disabled' : ''}>${money(E.cost)}</button>`}</div>`;
  }).join('');
}

function bindPanel(info) {
  const p = $('#panel');
  p.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => {
    const [k, i] = b.dataset.buy.split(':');
    if (buy(state, k, +i, info)) { sfx.buy(); refresh(info); } else sfx.error();
  }));
  const sb = $('#stockBtn');
  if (sb) sb.onclick = () => {
    const target = Math.max(10, Math.round(estimateCups(state, info) * STOCK_MARGIN));
    const before = state.cash;
    stockKeepingRent(target, info);
    if (state.cash < before) { sfx.buy(); toast(`Spent ${money(before - state.cash, true)} on supplies`); } else if (makeable() >= target) toast('Already stocked for that.'); else { sfx.error(); toast('Not enough cash for more.'); }
    refresh(info);
  };
  p.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => {
    const [d, k, dd] = b.dataset.step.split(':'); const dir = +dd;
    const r = d === 'cookies' ? state.cookies : recipeOf(state, d);
    if (k === 'price') r.price = round2(Math.max(0.1, Math.min(20, r.price + dir * (r.price >= 5 ? 0.25 : 0.05))));
    else if (k === 'ice') r.ice = Math.max(0, Math.min(10, r.ice + dir));
    else if (k === 'sugar') r.sugar = Math.max(0, Math.min(12, r.sugar + dir));
    else r[k] = Math.max(1, Math.min(12, r[k] + dir));
    sfx.click(); refresh(info);
  }));
  p.querySelectorAll('[data-drink]').forEach((b) => (b.onclick = () => { recipeDrink = b.dataset.drink; sfx.click(); refresh(info); }));
  p.querySelectorAll('[data-buydrink]').forEach((b) => (b.onclick = () => {
    const d = b.dataset.buydrink;
    if (buyDrink(state, d)) { sfx.achieve(); toast(`${DRINKS[d].icon} ${DRINKS[d].name} is on the menu! Buy its ingredients in Supplies.`, 3500); refresh(info); } else sfx.error();
  }));
  p.querySelectorAll('[data-buycookies]').forEach((b) => (b.onclick = () => {
    if (buyCookies(state)) { sfx.achieve(); toast('🍪 Cookies are on sale! Buy some in Supplies, or tap Stock up.', 3500); refresh(info); } else sfx.error();
  }));
  p.querySelectorAll('[data-cookieon]').forEach((b) => (b.onclick = () => { state.cookies.on = !state.cookies.on; sfx.click(); refresh(info); }));
  p.querySelectorAll('[data-menu]').forEach((b) => (b.onclick = () => {
    const d = b.dataset.menu, r = recipeOf(state, d);
    r.on = !(r.on !== false);
    if (!DRINK_KEYS.some((k) => drinkOwned(state, k) && recipeOf(state, k).on !== false)) { r.on = true; toast('Keep at least one drink on the menu.'); }
    sfx.click(); refresh(info);
  }));
  p.querySelectorAll('[data-loc]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.loc;
    if (buyLocation(state, k)) {
      sfx.achieve(); const st = state.stands[k]; st.open = true; st.helpers = 1; st.crew = crewAt(state, k);
      toast(`${LOCATIONS[k].icon} ${LOCATIONS[k].name} is yours! ${st.crew[0].name} (Steady) will run it. Hire someone else there, or work there yourself.`, 4000); refresh(info);
    } else sfx.error();
  }));
  p.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.open, st = state.stands[k];
    st.open = !st.open;
    if (st.open && k !== state.here && st.helpers === 0) { st.helpers = 1; st.crew = crewAt(state, k); toast(`${st.crew[0].name} (Steady) will run the ${LOCATIONS[k].name}.`); }
    if (!openStands(state).length) { st.open = true; toast('At least one stand has to open.'); }
    sfx.click(); refresh(info);
  }));
  p.querySelectorAll('[data-here]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.here; state.here = k; state.stands[k].open = true; sfx.click(); refresh(info);
  }));
  p.querySelectorAll('[data-hire]').forEach((b) => (b.onclick = () => { sfx.click(); showHiring(b.dataset.hire, info); }));
  p.querySelectorAll('[data-fire]').forEach((b) => (b.onclick = () => {
    const [k, i] = b.dataset.fire.split(':'); const c = crewAt(state, k)[+i];
    const wasOpen = state.stands[state.here].open;
    if (letGo(state, k, +i)) {
      sfx.click(); refresh(info);
      toast(`${c.name} has left the ${LOCATIONS[k].name}.${!wasOpen && state.stands[state.here].open ? ` At least one stand has to open, so your ${LOCATIONS[state.here].name} is open again.` : ''}`);
    }
  }));
  p.querySelectorAll('[data-sprice]').forEach((b) => (b.onclick = () => {
    const [k, d] = b.dataset.sprice.split(':'); const st = state.stands[k];
    const cur = priceAt(state, k);
    st.price = round2(Math.max(0.1, Math.min(20, cur + +d * (cur >= 5 ? 0.25 : 0.05))));
    sfx.click(); refresh(info);
  }));
  p.querySelectorAll('[data-sreset]').forEach((b) => (b.onclick = () => { state.stands[b.dataset.sreset].price = null; sfx.click(); refresh(info); }));
  p.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.up;
    if (buyUpgrade(state, k)) { sfx.achieve(); toast(`🏗️ ${LOCATIONS[k].name} is now a ${STAND_LEVELS[state.stands[k].level].toLowerCase()}`); refresh(info); } else sfx.error();
  }));
  p.querySelectorAll('[data-eq]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.eq;
    if (buyEquip(state, k)) { sfx.achieve(); toast(`${EQUIPMENT[k].icon} Bought ${EQUIPMENT[k].name}`); refresh(info); } else sfx.error();
  }));
}

// buy supplies but keep enough cash back for today's rent and wages
function stockKeepingRent(target, info) {
  const reserve = Math.min(dailyCosts(state).total, Math.max(0, state.cash - starterCost(state, info)));
  state.cash = round2(state.cash - reserve);
  try { stockFor(state, target, info); } finally { state.cash = round2(state.cash + reserve); }
}

function tryOpen() {
  const info = today(state);
  if (makeable() === 0) {
    if (state.cash < starterCost(state, info)) { sfx.error(); return offerLoan(); }
    const target = Math.max(10, Math.round(estimateCups(state, info) * STOCK_MARGIN));
    const before = state.cash;
    stockKeepingRent(target, info);
    if (makeable() === 0) {
      sfx.error(); refresh(info);
      if (state.cash < starterCost(state, info)) return offerLoan();
      toast('You need lemons, sugar, cups (and ice) to sell anything.'); return;
    }
    toast(`Stocked up for you: ${money(before - state.cash, true)} of supplies.`);
  }
  const costs = dailyCosts(state);
  if (costs.total > 0 && state.cash < costs.total) {
    sfx.error();
    toast(`Rent and wages today come to ${money(costs.total)}, but you have ${money(state.cash, true)}. Close a stand or send a helper home.`, 4200);
    tab = 'stands'; renderMorning(); return;
  }
  sfx.open();
  startDay();
}

function showHiring(k, info) {
  const st = state.stands[k], apps = applicants(state, k);
  const hiredToday = new Set(crewAt(state, k).map((c) => c.name + c.trait));
  modal.innerHTML = `<div class="sheet"><h2>Hire for the ${LOCATIONS[k].name}</h2>
    <p class="sub">Today's applicants. New faces show up each morning. Wages are paid only on days the stand opens.</p>
    ${apps.map((a, i) => { const T = TRAITS[a.trait]; const taken = hiredToday.has(a.name + a.trait); return `<div class="row-card eq"><div class="eq-icon">${T.icon}</div><div class="eq-main"><b>${esc(a.name)} · ${T.name}</b><p>${T.desc}</p></div>
      ${taken ? '<span class="owned-tag">Hired ✓</span>' : `<button class="btn sm primary" data-app="${i}">Hire · ${money(T.wage)}/day</button>`}</div>`; }).join('')}
    <p class="sub">${st.helpers} of ${MAX_HELPERS} helpers here. Tap a helper's name on the Stands tab to let them go.</p>
    <div class="btns"><button class="btn" id="btnHireClose">Done</button></div></div>`;
  modal.hidden = false;
  modal.querySelectorAll('[data-app]').forEach((b) => (b.onclick = () => {
    const a = apps[+b.dataset.app];
    if (hire(state, k, a)) { st.open = true; sfx.achieve(); toast(`${TRAITS[a.trait].icon} ${a.name} joins the ${LOCATIONS[k].name}!`); }
    modal.hidden = true; save(); refresh(info);
  }));
  $('#btnHireClose').onclick = () => { modal.hidden = true; sfx.click(); refresh(info); };
}

function offerLoan() {
  modal.innerHTML = `<div class="sheet"><h2>Out of money</h2>
    <p class="sub">You can't afford enough supplies to open. Your family will lend you ${money(LOAN)}. Half of each profitable day goes to paying it back${state.mode === 'season' ? ', and anything still owed counts against your final score' : ''}.</p>
    <div class="btns"><button class="btn primary" id="lYes">Borrow ${money(LOAN)}</button><button class="btn ghost" id="lNo">Not now</button></div></div>`;
  modal.hidden = false;
  $('#lYes').onclick = () => { takeLoan(state); save(); modal.hidden = true; sfx.buy(); renderMorning(); };
  $('#lNo').onclick = () => { modal.hidden = true; };
}

// ---------- the day ----------
let dayRaf = 0, playing = null;
function stopLoops() { cancelAnimationFrame(titleRaf); cancelAnimationFrame(dayRaf); titleRaf = dayRaf = 0; window.onresize = null; }

function startDay() {
  stopLoops();
  const leftAtOpen = makeable();
  const startCash = state.cash, startRep = state.rep;
  const { events, summary } = runDay(state);
  state.pendingResults = true;
  meta.lifetimeCups += summary.cups;
  save(); saveMeta();
  updateHud();
  // during playback the HUD shows the day being played and counts cash up from the morning amount
  $('#hudDay').textContent = state.mode === 'season' ? `Day ${summary.day} / ${SEASON_DAYS}` : `Day ${summary.day} · Endless`;
  $('#hudCash').textContent = money(startCash, true);
  $('#hudRep').textContent = stars(startRep) + ' ' + Math.round(startRep);
  const stands = summary.stands;
  let view = stands.includes(state.here) ? state.here : stands[0];
  screen.innerHTML = `
    <div class="day">
      ${stands.length > 1 ? `<div class="stand-tabs">${stands.map((k) => `<button class="stand-tab ${k === view ? 'on' : ''}" data-view="${k}">${LOCATIONS[k].icon} ${LOCATIONS[k].name} <span data-sc="${k}">0</span></button>`).join('')}</div>` : ''}
      <div class="scene-wrap"><canvas id="cv"></canvas><div class="clock" id="clock">9:00 AM</div><div class="paused-tag" id="pausedTag" hidden>Paused</div></div>
      <div class="day-stats">
        <div class="ds"><b id="dsCups">0</b><span>cups sold</span></div>
        <div class="ds"><b id="dsCash">$0</b><span>taken in</span></div>
        <div class="ds"><b id="dsLeft">${leftAtOpen}</b><span>cups left</span></div>
      </div>
      <div class="feed" id="feed"></div>
      <div class="speed-bar">
        <button class="btn" data-speed="1">1×</button><button class="btn" data-speed="2">2×</button><button class="btn" data-speed="4">4×</button><button class="btn" id="btnSkip">Skip ⏭</button>
      </div>
    </div>`;
  const cv = $('#cv');
  const sc = createScene(cv);
  let left = leftAtOpen;
  const setupScene = () => sc.setup({ loc: view, weather: summary.weather, temp: summary.temp, price: summary.prices[view], gameday: summary.gameday, event: summary.event, rival: summary.rival && summary.rival.key === view ? summary.rival : null, soldOut: left === 0, menu: summary.menu, cookies: !!summary.cookies });
  setupScene();
  window.onresize = () => sc.resize();

  const DURATION = 32; // seconds at 1x
  let t = 0, idx = 0, cups = 0, cash = 0;
  const perStand = {}; stands.forEach((k) => (perStand[k] = 0));
  let speed = meta.speed || 1;
  playing = { paused: false };
  const markSpeed = () => screen.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('on', +b.dataset.speed === speed));
  markSpeed();
  screen.querySelectorAll('[data-speed]').forEach((b) => (b.onclick = () => { speed = +b.dataset.speed; meta.speed = speed; saveMeta(); markSpeed(); sfx.click(); }));
  screen.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => {
    view = b.dataset.view; screen.querySelectorAll('[data-view]').forEach((x) => x.classList.toggle('on', x.dataset.view === view)); setupScene(); sfx.click();
  }));
  const feed = $('#feed');
  let lastFeed = 0;
  const multiDrink = (summary.menu || ['classic']).length > 1;
  const addFeed = (ev) => {
    // at high speed, keep the feed readable: at most ~6 new lines a second
    const now = performance.now();
    if (now - lastFeed < 160) return;
    lastFeed = now;
    const R = REASONS[ev.reason];
    const where = (stands.length > 1 ? LOCATIONS[ev.key].icon + ' ' : '') + (multiDrink && ev.paid ? DRINKS[ev.drink].icon + ' ' : '');
    const d = document.createElement('div');
    d.className = R.good ? 'good' : 'bad';
    d.innerHTML = `${where}${R.emoji} ${R.text}${ev.cookie ? ' 🍪' : ''}${ev.paid ? ` <span style="color:var(--mint)">+${money(ev.price + (ev.cookie ? summary.cookiePrices[ev.key] : 0), true)}</span>` : ''}`;
    feed.prepend(d);
    while (feed.children.length > 6) feed.lastChild.remove();
  };
  const finish = () => {
    stopLoops(); playing = null;
    state.pendingResults = true; save();
    sfx.close();
    showResults(summary);
  };
  $('#btnSkip').onclick = () => { sfx.click(); finish(); };

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!playing) return;
    if (!playing.paused) {
      t += (dt * speed) / DURATION;
      while (idx < events.length && events[idx].t <= t) {
        const ev = events[idx++];
        if (ev.paid) {
          cups++; cash += ev.price + (ev.cookie ? summary.cookiePrices[ev.key] : 0); perStand[ev.key]++; left = Math.max(0, left - 1);
          if (left === 0) sc.setSoldOut(true);
          if (ev.key === view) sfx.coin();
        } else if (ev.kind === 'no' && ev.key === view) sfx.sad();
        if (ev.key === view) sc.spawn(ev);
        if (ev.kind !== 'pass' && (ev.key === view || Math.random() < 0.3)) addFeed(ev);
      }
      sc.update(dt * speed);
      $('#clock').textContent = clockText(t);
      $('#hudCash').textContent = money(startCash + cash, true);
      $('#dsCups').textContent = cups; $('#dsCash').textContent = money(cash, true); $('#dsLeft').textContent = left;
      stands.forEach((k) => { const e = screen.querySelector(`[data-sc="${k}"]`); if (e) e.textContent = perStand[k]; });
      if (t >= 1.02) return finish();
    }
    sc.draw(Math.min(1, t));
    dayRaf = requestAnimationFrame(loop);
  };
  dayRaf = requestAnimationFrame(loop);
}

function setPaused(p) {
  if (!playing) return;
  playing.paused = p;
  const tag = $('#pausedTag'); if (tag) tag.hidden = !p;
}

// ---------- results ----------
function showResults(R) {
  stopLoops();
  if (!R.prices) { R.prices = {}; R.stands.forEach((k) => (R.prices[k] = R.price)); } // results saved by v1
  updateHud();
  const t = R.tally;
  const order = ['yum', 'good', 'ok', 'sour', 'sweet', 'watery', 'strong', 'fruity', 'bland', 'bitter', 'plain', 'warm', 'icy', 'pricey', 'rival', 'soldout', 'line'];
  const maxT = Math.max(1, ...order.map((k) => t[k] || 0));
  const bars = order.filter((k) => t[k] > 0).map((k) => {
    const Rr = REASONS[k];
    return `<div class="bar"><span>${Rr.emoji} ${Rr.text}</span><div class="track"><div class="fill" style="width:${(t[k] / maxT) * 100}%;background:${Rr.good ? 'var(--mint)' : k === 'pricey' ? 'var(--orange)' : 'var(--red)'}"></div></div><b>${t[k]}</b></div>`;
  }).join('');
  const W = WEATHER[R.weather];
  const fcChanged = R.forecast.weather !== R.weather || Math.abs(R.forecast.temp - R.temp) >= 3;
  modal.innerHTML = `<div class="sheet">
    <h2>Day ${R.day} results</h2>
    <p class="sub">${W.icon} ${W.name}, ${R.temp}°F${fcChanged && !state.equip.radio ? ` (forecast said ${WEATHER[R.forecast.weather].name.toLowerCase()}, ${R.forecast.temp}°F)` : ''}${R.event ? ` · ${EVENTS[R.event].icon} ${EVENTS[R.event].name}` : ''}${R.city ? ` · ${CITY_EVENTS[R.city.key].icon} ${CITY_EVENTS[R.city.key].name}` : ''}</p>
    <div class="big-profit ${R.profit >= 0 ? 'pos' : 'neg'}">${R.profit >= 0 ? '+' : ''}${money(R.profit, true)}</div>
    <div class="ledger">
      <div class="stat-line"><span>${pl(R.cups, 'cup')} sold${R.stands.length === 1 ? ` × ${money(R.prices[R.stands[0]], true)}` : ''}</span><b>${money(R.revenue - (R.cookies ? R.cookies.revenue : 0), true)}</b></div>
      ${R.cookies ? `<div class="stat-line"><span>🍪 ${pl(R.cookies.sold, 'cookie')} sold</span><b>${money(R.cookies.revenue, true)}</b></div>` : ''}
      ${R.supplies > 0 ? `<div class="stat-line"><span>Supplies bought this morning</span><b>-${money(R.supplies, true)}</b></div>` : ''}
      ${R.repaid ? `<div class="stat-line"><span>Paid back to family (still owe ${money(R.debt, true)})</span><b>-${money(R.repaid, true)}</b></div>` : ''}
      ${R.rent ? `<div class="stat-line"><span>Rent</span><b>-${money(R.rent)}</b></div>` : ''}
      ${R.wages ? `<div class="stat-line"><span>Helper wages</span><b>-${money(R.wages)}</b></div>` : ''}
      <div class="stat-line"><span>Reputation</span><b class="${R.repDelta >= 0 ? 'pos' : 'neg'}">${Math.round(R.rep)} (${R.repDelta >= 0 ? '+' : ''}${R.repDelta})</b></div>
      ${R.perDrink && Object.keys(R.perDrink).length > 1 ? Object.entries(R.perDrink).map(([k, v]) => `<div class="stat-line"><span>${DRINKS[k].icon} ${DRINKS[k].name}</span><b>${v.cups} cups · ${money(v.revenue)}</b></div>`).join('') : ''}
      ${R.stands.length > 1 ? R.stands.map((k) => `<div class="stat-line"><span>${LOCATIONS[k].icon} ${LOCATIONS[k].name} @ ${money(R.prices[k], true)}</span><b>${R.perStand[k].cups} cups · ${money(R.perStand[k].revenue)}</b></div>`).join('') : ''}
    </div>
    <p class="sub" style="margin:8px 0 0">${R.people} people walked by, ${R.stoppers} stopped. What they said:</p>
    <div class="bars">${bars || '<i style="color:var(--dim)">Nobody stopped.</i>'}</div>
    ${R.soldOutAt != null ? `<p class="sub" style="color:var(--orange)">🚫 Sold out at ${clockText(R.soldOutAt)}. ${R.tally.soldout} people left empty-handed.</p>` : ''}
    ${R.rival ? `<p class="sub">⚔️ ${esc(R.rival.name)} took ${R.rivalCups} customers at your ${LOCATIONS[R.rival.key].name}.</p>` : ''}
    ${R.rivalNews ? `<p class="sub" style="color:${R.rivalNews.kind === 'beaten' ? 'var(--mint)' : 'var(--lemon)'}">${rivalNewsText(R.rivalNews)}</p>` : ''}
    <p class="sub">📦 Left for tomorrow: ${SUPPLY_KEYS.filter((k) => state.inv[k] > 0 || ['lemons', 'sugar', 'ice', 'cups'].includes(k)).map((k) => `${SUPPLIES[k].icon} ${num(state.inv[k])}`).join(' · ')} (${leftoverText()})</p>
    <p class="sub">${R.spoiled ? `🍋 ${pl(R.spoiled, 'lemon')} spoiled overnight. ` : ''}${R.berriesSpoiled ? `🍓 ${pl(R.berriesSpoiled, 'strawberry', 'strawberries')} went bad. ` : ''}${R.cookies && R.cookies.stale ? `🍪 ${pl(R.cookies.stale, 'cookie')} went stale. ` : ''}${R.cookies && R.cookies.missed >= 3 ? `🍪 Out of cookies: ${R.cookies.missed} more wanted one. ` : ''}${R.melted ? `🧊 ${pl(R.melted, 'ice cube')} melted.` : ''}</p>
    ${historyChart()}
    <div class="btns"><button class="btn primary" id="btnNext">${state.over ? 'See season results ▶' : 'Next morning ▶'}</button></div>
  </div>`;
  modal.hidden = false;
  $('#btnNext').onclick = () => {
    sfx.click(); modal.hidden = true; state.pendingResults = false; save();
    checkAchievements(R);
    recordEndless();
    renderMorning();
  };
}

function clockText(t) {
  const hour = OPEN_HOUR + Math.min(1, t) * HOURS;
  const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60 / 15) * 15;
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`;
}
function rivalNewsText(n) {
  const where = LOCATIONS[n.key].name;
  if (n.kind === 'beaten') return `🏆 ${n.name} gave up and left your ${where}! Their customers are yours now (+10% people there for good, +4 reputation).`;
  if (n.kind === 'left') return `👋 ${n.name}'s lease at your ${where} ran out and they left.`;
  return `⚔️ A rival, ${n.name}, is setting up at your ${where} tomorrow.`;
}

function historyChart() {
  const h = state.history.slice(-30);
  if (h.length < 2) return '';
  const max = Math.max(...h.map((d) => d.profit), 1), min = Math.min(0, ...h.map((d) => d.profit));
  const W = 300, H = 80, bw = W / h.length;
  const y = (v) => H - ((v - min) / (max - min || 1)) * (H - 6) - 3;
  const bars = h.map((d, i) => `<rect x="${i * bw + 1}" y="${Math.min(y(d.profit), y(0))}" width="${bw - 2}" height="${Math.max(1, Math.abs(y(d.profit) - y(0)))}" rx="2" fill="${d.profit >= 0 ? '#5fd068' : '#ff6b6b'}"/>`).join('');
  return `<p class="sub" style="margin:6px 0 2px">Daily profit, last ${h.length} days</p><svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${bars}<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#4a3b78"/></svg>`;
}

function recordEndless() {
  if (state.mode !== 'endless') return;
  if (!state.runId) state.runId = Date.now();
  const list = meta.scores.endless;
  let e = list.find((x) => x.runId === state.runId);
  if (!e) { e = { runId: state.runId, cash: 0, day: 0, date: new Date().toISOString().slice(0, 10) }; list.push(e); }
  e.cash = Math.max(e.cash, worth(state)); e.day = state.day - 1;
  list.sort((a, b) => b.cash - a.cash); meta.scores.endless = list.slice(0, 10);
  saveMeta(); save();
}

// ---------- season end ----------
function showSeasonEnd() {
  stopLoops(); updateHud();
  const score = worth(state);
  const medal = medalFor(score);
  if (!state.scored) {
    state.scored = true;
    meta.seasons++;
    meta.scores.season.push({ cash: score, medal, date: new Date().toISOString().slice(0, 10), cups: state.stats.cups, stands: Object.keys(state.owned).length });
    meta.scores.season.sort((a, b) => b.cash - a.cash);
    meta.scores.season = meta.scores.season.slice(0, 10);
    saveMeta(); save();
    checkAchievements(state.lastResult);
  }
  const rank = meta.scores.season.findIndex((s) => s.cash === score) + 1;
  screen.innerHTML = `<div class="title">
    <div class="medal">${medalEmoji(medal) || '🍋'}</div>
    <h1 style="font-size:34px">Season over!</h1>
    <p class="tag">You finished with <b style="color:var(--mint)">${money(score, true)}</b>${state.debt > 0 ? ` (after the ${money(state.debt, true)} you still owe)` : ''}, sold ${num(state.stats.cups)} cups and ended at ${Math.round(state.rep)} reputation.</p>
    <p class="tag">${medal ? `${medal[0].toUpperCase() + medal.slice(1)} medal!` : `Bronze needs ${money(TARGETS.bronze)}.`} ${rank ? `#${rank} on your score table.` : ''}<br>🥉 ${money(TARGETS.bronze)} · 🥈 ${money(TARGETS.silver)} · 🥇 ${money(TARGETS.gold)}</p>
    <div class="btns">
      <button class="btn primary" id="eNew">New season</button>
      <button class="btn" id="eKeep">Keep playing (endless)</button>
      <button class="btn ghost" id="eScores">Score table</button>
      <button class="btn ghost" id="eTitle">Title screen</button>
    </div></div>`;
  $('#eNew').onclick = () => { state = newGame('season'); save(); tab = 'supplies'; renderMorning(); };
  $('#eKeep').onclick = () => { state.mode = 'endless'; state.over = false; state.runId = Date.now(); save(); renderMorning(); };
  $('#eScores').onclick = () => openScores();
  $('#eTitle').onclick = () => renderTitle();
}

// ---------- menus ----------
function openMenu() {
  const inDay = !!playing;
  setPaused(true);
  modal.innerHTML = `<div class="sheet"><h2>Paused</h2><p class="sub">${state ? (state.mode === 'season' ? `Season · day ${Math.min(state.day, SEASON_DAYS)} of ${SEASON_DAYS}` : `Endless · day ${state.day}`) : ''}</p>
    <div class="btns">
      <button class="btn primary" id="mResume">Resume</button>
      <button class="btn" id="mHelp">How to play</button>
      <button class="btn" id="mAch">Achievements (${Object.keys(meta.ach).length}/${ACHIEVEMENTS.length})</button>
      <button class="btn" id="mScores">Score table</button>
      <button class="btn" id="mMute">${isMuted() ? '🔇 Sound off' : '🔊 Sound on'}</button>
      <button class="btn ghost" id="mTitle">Save and go to title</button>
    </div></div>`;
  modal.hidden = false;
  $('#mResume').onclick = () => { modal.hidden = true; setPaused(false); };
  $('#mHelp').onclick = () => openHelp(true);
  $('#mAch').onclick = () => openAchievements(true);
  $('#mScores').onclick = () => openScores(true);
  $('#mMute').onclick = () => { meta.muted = !isMuted(); setMuted(meta.muted); saveMeta(); updateHud(); openMenu(); };
  $('#mTitle').onclick = () => {
    modal.hidden = true;
    if (inDay) { playing = null; state.pendingResults = true; }
    save(); renderTitle();
  };
}
function backBtn(fromMenu) { return `<div class="btns"><button class="btn primary" id="mBack">${fromMenu ? 'Back' : 'Close'}</button></div>`; }
function bindBack(fromMenu) { $('#mBack').onclick = () => { if (fromMenu) openMenu(); else modal.hidden = true; }; }

function openHelp(fromMenu) {
  modal.innerHTML = `<div class="sheet help"><h2>How to play</h2>
    <p><b>Each morning</b> read the forecast, buy supplies, set your recipe and price, then open the stand.</p>
    <p><b>Recipe.</b> Lemons and sugar go in each pitcher (10 cups). Most people like about 5 lemons to 4 sugar. Hotter days want more ice per cup.</p>
    <p><b>Cookies.</b> Start selling cookies in the Recipe tab. Drink buyers often add one, most at lunchtime and on cool days. A third of leftovers go stale overnight.</p>
    <p><b>Menu.</b> Add Pink Lemonade (strawberries) and Iced Tea (tea bags) in the Recipe tab. Every passerby has a favorite drink; families love pink lemonade, shoppers, travelers and fans like iced tea, especially on cool days. People who find their favorite stop more and pay more.</p>
    <p><b>Price.</b> Hot days, rich crowds and a good reputation let you charge more. The morning tip names the price that earns the most for today's forecast. At a good price about 1 in 5 people who stop still say "Too pricey"; that's normal.</p>
    <p><b>Customers tell you why.</b> "Too sour", "Watery", "It's warm!", "Sold out", "Line's too long". The morning tip reads yesterday's complaints for you.</p>
    <p><b>Reputation</b> carries over. Happy customers bring more people and let you raise prices. Selling out or long lines hurt it.</p>
    <p><b>Supplies spoil.</b> Ice melts overnight and 20% of lemons go bad, unless you own a cooler or fridge.</p>
    <p><b>Grow.</b> Buy new spots (park, boardwalk, stadium). You work one stand; every other open stand needs a helper. Extra helpers serve faster.</p>
    <p><b>City events.</b> Every couple of weeks the city has something on for several days: a Summer Fair, a Tourist Week, a Convention, or Roadworks outside one of your spots. You get a few days' warning on the morning screen, so you can stock up, move staff or reprice ahead of time.</p>
    <p><b>Staff.</b> Tap ＋ Hire on a stand to meet today's applicants. Each has a trait: 🙂 Steady all-rounders, 🐣 cheap but slow Rookies, ⚡ Speedy hands for long lines, 😄 Charmers who wave more people over, and 💬 Upsellers who get a little more per cup and sell more cookies. Tap a helper to let them go.</p>
    <p><b>Events.</b> Heatwaves, marathons, festivals, parades and game days bring crowds to certain places. Glut and shortage days change supply prices.</p>
    <p><b>Season:</b> ${SEASON_DAYS} days. Finish with ${money(TARGETS.bronze)} for bronze, ${money(TARGETS.silver)} for silver and ${money(TARGETS.gold)} for gold. <b>Endless</b> never ends, and the town keeps growing.</p>
    <p><b>Keys:</b> Enter opens the stand or goes to the next day, Space pauses, 1/2/4 set speed, M mutes.</p>
    ${backBtn(fromMenu)}</div>`;
  modal.hidden = false; bindBack(fromMenu);
}
function openAchievements(fromMenu) {
  modal.innerHTML = `<div class="sheet"><h2>Achievements</h2><p class="sub">${Object.keys(meta.ach).length} of ${ACHIEVEMENTS.length} unlocked</p>
    <div class="ach-grid">${ACHIEVEMENTS.map((a) => `<div class="ach ${meta.ach[a.id] ? 'got' : ''}"><span class="ai">${a.icon}</span><b>${a.name}</b>${a.desc}</div>`).join('')}</div>
    ${backBtn(fromMenu)}</div>`;
  modal.hidden = false; bindBack(fromMenu);
}
function openScores(fromMenu) {
  const s = meta.scores.season, e = meta.scores.endless;
  modal.innerHTML = `<div class="sheet"><h2>Score table</h2>
    <p class="sub">30-day seasons (final cash)</p>
    ${s.length ? `<table class="scores"><tr><th>#</th><th>Cash</th><th>Medal</th><th>Cups</th><th>Date</th></tr>${s.map((x, i) => `<tr><td>${i + 1}</td><td>${money(x.cash)}</td><td>${medalEmoji(x.medal) || '–'}</td><td>${num(x.cups || 0)}</td><td>${x.date}</td></tr>`).join('')}</table>` : '<p class="sub">No finished seasons yet.</p>'}
    <p class="sub" style="margin-top:14px">Endless (best cash)</p>
    ${e.length ? `<table class="scores"><tr><th>#</th><th>Best cash</th><th>Days</th><th>Date</th></tr>${e.map((x, i) => `<tr><td>${i + 1}</td><td>${money(x.cash)}</td><td>${x.day}</td><td>${x.date}</td></tr>`).join('')}</table>` : '<p class="sub">No endless runs yet.</p>'}
    <p class="sub" style="margin-top:12px">Lifetime cups sold: ${num(meta.lifetimeCups)}</p>
    ${backBtn(fromMenu)}</div>`;
  modal.hidden = false; bindBack(fromMenu);
}

// ---------- keyboard ----------
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'm') { $('#btnMute').click(); return; }
  if (k === ' ' && playing) { e.preventDefault(); if (modal.hidden) openMenu(); else { modal.hidden = true; setPaused(false); } return; }
  if (k === 'escape') { if (!modal.hidden && !$('#btnNext')) { modal.hidden = true; setPaused(false); } else if (state && modal.hidden) openMenu(); return; }
  if (k === 'enter') {
    if (!modal.hidden && $('#btnNext')) { $('#btnNext').click(); e.preventDefault(); }
    else if (modal.hidden && $('#btnOpen')) { $('#btnOpen').click(); e.preventDefault(); }
  }
  if (playing && ['1', '2', '4'].includes(k)) screen.querySelector(`[data-speed="${k}"]`)?.click();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !playing.paused) openMenu(); });
// Clicking into another window pauses a running day too. The click that brings the player back can land on
// the pause menu, so the first press after returning is swallowed (whether focus arrives before or after it).
let blurGuard = false, swallowUntil = 0, guardTimer = 0;
window.addEventListener('blur', () => {
  if (!playing || playing.paused) return;
  openMenu();
  blurGuard = true; clearTimeout(guardTimer);
});
window.addEventListener('focus', () => {
  if (!blurGuard) return;
  clearTimeout(guardTimer);
  guardTimer = setTimeout(() => { blurGuard = false; }, 600);
});
for (const type of ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click']) {
  window.addEventListener(type, (e) => {
    const down = type === 'pointerdown' || type === 'mousedown' || type === 'touchstart';
    if (down && blurGuard) { blurGuard = false; clearTimeout(guardTimer); swallowUntil = performance.now() + 800; }
    if (performance.now() < swallowUntil) { e.preventDefault(); e.stopImmediatePropagation(); if (type === 'click') swallowUntil = 0; }
  }, { capture: true, passive: false });
}

// test hook
window.__lemonade = { get state() { return state; }, get meta() { return meta; }, money };

renderTitle();

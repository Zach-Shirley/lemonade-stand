// Achievements. test(state, lastDaySummary, meta) runs after each day and at season end.
import { EQUIP_KEYS, medalFor, SEASON_DAYS, MAX_LEVEL, worth } from './sim.js';

const sum = (R) => R || {};
const tasteBad = (t) => t.sour + t.sweet + t.watery + t.strong + t.warm + t.icy;
const seasonDone = (s) => s.mode === 'season' && s.over;

export const ACHIEVEMENTS = [
  { id: 'first', icon: '🍋', name: 'First Sale', desc: 'Sell your first cup.', test: (s) => s.stats.cups >= 1 },
  { id: 'cups50', icon: '🐝', name: 'Busy Bee', desc: 'Sell 50 cups in one day.', test: (s) => s.stats.bestCups >= 50 },
  { id: 'cups200', icon: '🚦', name: 'Rush Hour', desc: 'Sell 200 cups in one day.', test: (s) => s.stats.bestCups >= 200 },
  { id: 'cups600', icon: '🌊', name: 'Lemon Flood', desc: 'Sell 600 cups in one day.', test: (s) => s.stats.bestCups >= 600 },
  { id: 'profit100', icon: '💵', name: 'Benjamin', desc: 'Make $100 profit in one day.', test: (s) => s.stats.bestDay >= 100 },
  { id: 'profit500', icon: '💰', name: 'Big Day', desc: 'Make $500 profit in one day.', test: (s) => s.stats.bestDay >= 500 },
  { id: 'profit2000', icon: '🤑', name: 'Payday', desc: 'Make $2,000 profit in one day.', test: (s) => s.stats.bestDay >= 2000 },
  { id: 'rep90', icon: '⭐', name: 'Local Legend', desc: 'Reach 90 reputation.', test: (s) => s.rep >= 90 },
  { id: 'perfect', icon: '🎯', name: 'Perfect Pour', desc: 'Serve 40+ cups in a day with no taste complaints.', test: (s, R) => sum(R).cups >= 40 && tasteBad(R.tally) === 0 },
  { id: 'park', icon: '🌳', name: 'Branching Out', desc: 'Buy the City Park spot.', test: (s) => !!s.owned.park },
  { id: 'beach', icon: '🏖️', name: 'Boardwalk Boss', desc: 'Buy the Boardwalk spot.', test: (s) => !!s.owned.beach },
  { id: 'stadium', icon: '🏟️', name: 'Big Leagues', desc: 'Buy the Stadium Gate spot.', test: (s) => !!s.owned.stadium },
  { id: 'mall', icon: '🛍️', name: 'Rainproof', desc: 'Buy the Mall Food Court spot.', test: (s) => !!s.owned.mall },
  { id: 'airport', icon: '✈️', name: 'Frequent Flyer', desc: 'Buy the Airport Terminal spot.', test: (s) => !!s.owned.airport },
  { id: 'upgrade', icon: '🏗️', name: 'Moving Up', desc: 'Upgrade any stand.', test: (s) => Object.values(s.stands).some((st) => st.level >= 1) },
  { id: 'cafe', icon: '☕', name: 'Lemonade Café', desc: 'Upgrade a stand all the way to a café.', test: (s) => Object.values(s.stands).some((st) => st.level >= MAX_LEVEL) },
  { id: 'empire', icon: '🗺️', name: 'Lemon Empire', desc: 'Run all six stands on the same day.', test: (s, R) => sum(R).stands && R.stands.length >= 6 },
  { id: 'rival1', icon: '⚔️', name: 'Turf War', desc: 'Drive a rival stand away.', test: (s) => s.stats.rivalsBeaten >= 1 },
  { id: 'rival5', icon: '👊', name: 'Undisputed', desc: 'Drive away 5 rival stands.', test: (s) => s.stats.rivalsBeaten >= 5 },
  { id: 'pinkdrink', icon: '🍓', name: 'Think Pink', desc: 'Add pink lemonade to your menu.', test: (s) => !!(s.drinks && s.drinks.pink.owned) },
  { id: 'teadrink', icon: '🧋', name: 'Steeped', desc: 'Add iced tea to your menu.', test: (s) => !!(s.drinks && s.drinks.tea.owned) },
  { id: 'fullmenu', icon: '📋', name: 'Full Menu', desc: 'Sell 50+ cups of each of three drinks in one day.', test: (s, R) => !!(R && R.perDrink) && Object.keys(R.perDrink).length >= 3 && Object.values(R.perDrink).every((v) => v.cups >= 50) },
  { id: 'cookie1', icon: '🍪', name: 'Snack Bar', desc: 'Sell your first cookie.', test: (s) => (s.stats.cookies || 0) >= 1 },
  { id: 'cookie1k', icon: '🥠', name: 'Crumb Trail', desc: 'Sell 1,000 cookies in one run.', test: (s) => (s.stats.cookies || 0) >= 1000 },
  { id: 'crew', icon: '🧑‍🤝‍🧑', name: 'Dream Team', desc: 'Employ all five kinds of helper at once.', test: (s) => new Set(Object.values(s.stands).flatMap((st) => (st.crew || []).slice(0, st.helpers).map((c) => c.trait))).size >= 5 },
  { id: 'fair', icon: '🎪', name: 'Big Top', desc: 'Sell 300 cups on a Summer Fair day.', test: (s, R) => !!(R && R.city && R.city.key === 'fair' && R.cups >= 300) },
  { id: 'chain', icon: '🔗', name: 'Lemon Chain', desc: 'Run four stands on the same day.', test: (s, R) => sum(R).stands && R.stands.length >= 4 },
  { id: 'loaded', icon: '🧰', name: 'Fully Loaded', desc: 'Own every piece of equipment.', test: (s) => EQUIP_KEYS.every((k) => s.equip[k]) },
  { id: 'storm', icon: '⛈️', name: 'Weathered', desc: 'Make a profit on a thunderstorm day.', test: (s) => s.stats.stormProfit },
  { id: 'heat', icon: '🔥', name: 'Heatwave Hero', desc: 'Sell 150 cups on a heatwave day.', test: (s) => s.stats.heatwaveBest >= 150 },
  { id: 'marathon', icon: '🏃', name: 'Fuel Station', desc: 'Sell 120 cups at the park on marathon day.', test: (s, R) => sum(R).event === 'marathon' && R.perStand.park && R.perStand.park.cups >= 120 },
  { id: 'gameday', icon: '📣', name: 'Halftime Hustle', desc: 'Sell 250 cups at the stadium on game day.', test: (s, R) => sum(R).gameday && R.perStand.stadium && R.perStand.stadium.cups >= 250 },
  { id: 'stocked', icon: '📦', name: 'Well Stocked', desc: 'Go 7 selling days in a row without selling out.', test: (s) => s.stats.noSoldoutDays >= 7 },
  { id: 'bronze', icon: '🥉', name: 'Bronze Season', desc: 'Finish a 30-day season with a bronze medal.', test: (s) => seasonDone(s) && !!medalFor(worth(s)) },
  { id: 'silver', icon: '🥈', name: 'Silver Season', desc: 'Finish a season with a silver medal.', test: (s) => seasonDone(s) && ['silver', 'gold'].includes(medalFor(worth(s))) },
  { id: 'gold', icon: '🥇', name: 'Gold Season', desc: 'Finish a season with a gold medal.', test: (s) => seasonDone(s) && medalFor(worth(s)) === 'gold' },
  { id: 'endless60', icon: '🌅', name: 'Long Summer', desc: 'Reach day 60 in endless mode.', test: (s) => s.mode === 'endless' && s.day > 60 },
  { id: 'cash10k', icon: '🏦', name: 'Lemon Baron', desc: 'Have $10,000 cash.', test: (s) => s.cash >= 10000 },
  { id: 'cash100k', icon: '👑', name: 'Citrus Tycoon', desc: 'Have $100,000 cash.', test: (s) => s.cash >= 100000 },
  { id: 'life10k', icon: '🥤', name: '10,000 Cups', desc: 'Sell 10,000 cups across all your runs.', test: (s, R, m) => m.lifetimeCups >= 10000 },
];
void SEASON_DAYS;

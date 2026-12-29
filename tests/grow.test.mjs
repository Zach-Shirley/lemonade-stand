import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/sim.js';
import { growthCards, buyGrowth, keepBack, ordinaryDay } from '../src/grow.js';

test('looking at the cards changes nothing in the game', () => {
  const s = S.newGame('season', 5), before = JSON.stringify(s);
  growthCards(s); ordinaryDay(s); keepBack(s);
  assert.equal(JSON.stringify(s), before);
});

test('every card costs what the shop charges, and buying it works once', () => {
  const s = S.newGame('endless', 9);
  s.cash = 1e6;
  for (let i = 0; i < 60; i++) {
    const cards = growthCards(s);
    if (!cards.length) break;
    const c = cards[i % cards.length], cash = s.cash;
    assert.equal(buyGrowth(s, c.kind, c.key), true, c.name);
    assert.ok(Math.abs(cash - s.cash - c.cost) < 0.01, `${c.name} said ${c.cost}, took ${cash - s.cash}`);
    assert.ok(!growthCards(s).some((x) => x.kind === c.kind && x.key === c.key && x.kind !== 'up'), `${c.name} offered again`);
  }
  assert.ok(S.LOCATION_KEYS.every((k) => s.owned[k]), 'the cards lead to every spot');
});

test('nothing can be bought without the money', () => {
  const s = S.newGame('season', 3);
  s.cash = 1;
  for (const c of growthCards(s)) assert.equal(buyGrowth(s, c.kind, c.key), false, c.name);
  assert.equal(s.cash, 1);
});

test('a new spot opens with someone to run it, and the day plays', () => {
  const s = S.newGame('season', 4);
  s.cash = 500;
  buyGrowth(s, 'loc', 'park');
  assert.ok(S.openStands(s).includes('park'));
  assert.equal(S.crewAt(s, 'park').length, 1);
  S.stockFor(s, 60);
  assert.ok(S.runDay(s).summary.stands.includes('park'));
});

test('late in a season, a card is only shown if it can pay for itself', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = S.newGame('season', seed);
    s.day = 28;
    for (const c of growthCards(s)) assert.ok(c.gain * 3 > c.cost, `${c.name} on day 28`);
  }
});

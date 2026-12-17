// Does each staff trait pay? The smart bot with every helper of one trait, season and endless.
import { smartTurn, playSeason } from '../src/bots.js';
import { worth, LOCATION_KEYS } from '../src/sim.js';
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const turnWith = (trait) => (s) => { smartTurn(s, trait === 'picks' ? {} : { traits: false }); if (trait && trait !== 'picks') for (const k of LOCATION_KEYS) if (s.stands[k]) s.stands[k].crew = [0, 1, 2].map(() => ({ name: 'X', trait })); };
const traits = (process.argv[2] || 'steady,picks,rookie,speedy,charmer,seller').split(',');
for (const [label, mode, days, seeds] of [['season', 'season', 30, 80], ['endless100', 'endless', 100, 12]]) {
  for (const t of traits) {
    const out = []; for (let i = 0; i < seeds; i++) out.push(worth(playSeason(turnWith(t), 2000 + i, mode, days)));
    console.log(label.padEnd(11), t.padEnd(8), 'median', Math.round(med(out)), 'avg', Math.round(avg(out)));
  }
}

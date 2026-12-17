// Canvas street scene: the stand, the weather and customers walking by.
import { REASONS, LOCATIONS, DRINKS } from './sim.js';

const SKINS = ['#f5d0b0', '#e8b48c', '#c98b5e', '#a0673f', '#7a4a2a', '#5a3620'];
const SHIRTS = ['#ff6b6b', '#5ec8ff', '#5fd068', '#ffd23f', '#b07cff', '#ff9f43', '#ff7ac6', '#3fd1c4', '#ffffff', '#4a6cff'];
const HAIR = ['#2a1a10', '#5a3a1a', '#d9a441', '#1a1a1a', '#a33', '#888'];

export function createScene(canvas) {
  const g = canvas.getContext('2d');
  let W = 300, H = 200, dpr = 1, k = 1;
  let loc = 'corner', weather = 'sunny', temp = 80, price = 1, gameday = false, event = null, clock = 0, rival = null, soldOut = false, menuList = ['classic'], cookieJar = false;
  let walkers = [], drops = [], flash = 0, coins = [];
  let seedN = 1;
  const rnd = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(150, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    k = Math.max(0.9, Math.min(1.45, H / 250));
  }

  function setup(o) {
    loc = o.loc; weather = o.weather; temp = o.temp; price = o.price; gameday = o.gameday; event = o.event; rival = o.rival || null; soldOut = !!o.soldOut; menuList = o.menu || ['classic']; cookieJar = !!o.cookies;
    walkers = []; coins = [];
    drops = [];
    const n = weather === 'storm' ? 140 : weather === 'rain' ? 80 : 0;
    for (let i = 0; i < n; i++) drops.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.6 });
  }

  function spawn(ev) {
    const groundY = H * 0.74;
    const fromLeft = rnd() < 0.5;
    const stopper = ev.kind !== 'pass';
    const lane = stopper ? 0 : (rnd() < 0.5 ? -1 : 1);
    walkers.push({
      x: fromLeft ? -20 : W + 20, dir: fromLeft ? 1 : -1,
      y: groundY + (6 + lane * 12 + (stopper ? 10 : 0) + (rnd() - 0.5) * 4) * k,
      speed: 46 + rnd() * 30, phase: rnd() * 6,
      skin: SKINS[(rnd() * SKINS.length) | 0], shirt: SHIRTS[(rnd() * SHIRTS.length) | 0], hair: HAIR[(rnd() * HAIR.length) | 0],
      pants: rnd() < 0.5 ? '#334' : '#5a4a7a', size: (0.85 + rnd() * 0.3) * k, kid: rnd() < 0.15,
      ev, stopper, state: 'walk', timer: 0, bubble: 0,
      targetX: W / 2 + ((fromLeft ? -34 : 34) + (rnd() - 0.5) * 14) * k,
    });
    if (ev.reason === 'rival') { const w = walkers[walkers.length - 1]; w.targetX = W - 46 * k + (rnd() - 0.5) * 30 * k; w.y = H * 0.74 - (2 + rnd() * 4) * k; w.size *= 0.9; }
    if (walkers.length > 160) walkers.splice(0, walkers.length - 160);
  }

  function update(dt) {
    clock += dt;
    for (const w of walkers) {
      w.phase += dt * w.speed * 0.18;
      if (w.state === 'walk') {
        w.x += w.dir * w.speed * dt;
        if (w.stopper && ((w.dir > 0 && w.x >= w.targetX) || (w.dir < 0 && w.x <= w.targetX))) {
          w.x = w.targetX; w.state = 'wait'; w.timer = 0.45;
        }
      } else if (w.state === 'wait') {
        w.timer -= dt;
        if (w.timer <= 0) {
          w.state = 'leave'; w.bubble = 1.6;
          if (w.ev.paid) coins.push({ x: W / 2, y: H * 0.5, t: 0.8 });
        }
      } else {
        w.x += w.dir * w.speed * dt;
        w.bubble -= dt;
      }
    }
    walkers = walkers.filter((w) => w.x > -40 && w.x < W + 40);
    for (const c of coins) { c.t -= dt; c.y -= 40 * dt; }
    coins = coins.filter((c) => c.t > 0);
    for (const d of drops) { d.y += dt * 1.6 * d.s; d.x -= dt * 0.15; if (d.y > 1) { d.y -= 1; d.x = Math.random() * 1.2; } }
    if (weather === 'storm') { flash = Math.max(0, flash - dt * 3); if (Math.random() < dt * 0.15) flash = 1; }
  }

  function sky(dayFrac) {
    let top, bot;
    const hot = temp >= 95;
    if (weather === 'storm') { top = '#2b2f45'; bot = '#4b5070'; }
    else if (weather === 'rain') { top = '#5a6788'; bot = '#8b97b2'; }
    else if (weather === 'cloudy') { top = '#7d9cc4'; bot = '#c4d3e6'; }
    else if (hot) { top = '#ff9a4a'; bot = '#ffd98a'; }
    else { top = '#4aa8ff'; bot = '#bfe6ff'; }
    const gr = g.createLinearGradient(0, 0, 0, H * 0.75);
    gr.addColorStop(0, top); gr.addColorStop(1, bot);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // late afternoon glow
    if (dayFrac > 0.65 && weather !== 'storm') {
      g.fillStyle = `rgba(255,140,60,${(dayFrac - 0.65) * 0.5})`; g.fillRect(0, 0, W, H);
    }
    if (weather === 'sunny' || weather === 'partly') {
      const sx = W * (0.15 + dayFrac * 0.7), sy = H * (0.28 - Math.sin(dayFrac * Math.PI) * 0.16);
      g.fillStyle = hot ? 'rgba(255,240,180,.35)' : 'rgba(255,255,220,.3)';
      g.beginPath(); g.arc(sx, sy, hot ? 34 : 26, 0, 7); g.fill();
      g.fillStyle = hot ? '#fff2b0' : '#fff7c2'; g.beginPath(); g.arc(sx, sy, hot ? 20 : 16, 0, 7); g.fill();
    }
    const nc = { sunny: 1, partly: 3, cloudy: 6, rain: 7, storm: 8 }[weather];
    for (let i = 0; i < nc; i++) {
      const cx = ((i * 137 + clock * (6 + i)) % (W + 160)) - 80, cy = H * (0.1 + (i % 3) * 0.08);
      g.fillStyle = weather === 'storm' ? '#3a3e55' : weather === 'rain' ? '#9aa3b8' : 'rgba(255,255,255,.92)';
      cloud(cx, cy, 1 + (i % 2) * 0.4);
    }
  }
  function cloud(x, y, s) {
    g.beginPath();
    g.arc(x, y, 14 * s, 0, 7); g.arc(x + 16 * s, y - 6 * s, 16 * s, 0, 7); g.arc(x + 34 * s, y, 13 * s, 0, 7); g.arc(x + 17 * s, y + 5 * s, 14 * s, 0, 7);
    g.fill();
  }

  function backdrop() {
    const gy = H * 0.7;
    if (loc === 'corner') {
      const cols = ['#c76b5a', '#e0b062', '#7aa6c2', '#9c7bc0', '#6fb37a'];
      for (let i = 0; i < 6; i++) {
        const x = i * (W / 5) - 20, hw = W / 5 - 10, hh = 50 + (i % 3) * 14;
        g.fillStyle = cols[i % cols.length]; g.fillRect(x, gy - hh, hw, hh);
        g.fillStyle = '#5a3a3a'; g.beginPath(); g.moveTo(x - 6, gy - hh); g.lineTo(x + hw / 2, gy - hh - 22); g.lineTo(x + hw + 6, gy - hh); g.fill();
        g.fillStyle = 'rgba(255,240,180,.8)'; g.fillRect(x + 10, gy - hh + 14, 14, 12); g.fillRect(x + hw - 24, gy - hh + 14, 14, 12);
      }
      g.fillStyle = '#9a9aa8'; g.fillRect(0, gy, W, H - gy);
      g.fillStyle = '#55556a'; g.fillRect(0, H * 0.93, W, H * 0.07);
      g.fillStyle = '#b4b4c2'; for (let x = 0; x < W; x += 40) g.fillRect(x, gy, 2, H * 0.23);
    } else if (loc === 'park') {
      g.fillStyle = '#5fae55'; g.fillRect(0, gy - 30, W, H);
      for (let i = 0; i < 7; i++) {
        const x = i * (W / 6) + 10;
        g.fillStyle = '#6b4a2a'; g.fillRect(x - 4, gy - 50, 8, 30);
        g.fillStyle = i % 2 ? '#3f8f3f' : '#4aa04a'; g.beginPath(); g.arc(x, gy - 58, 24, 0, 7); g.fill();
      }
      g.fillStyle = '#d8c39a'; g.fillRect(0, gy + 4, W, H * 0.2);
      if (event === 'marathon') { g.fillStyle = '#ff5a5a'; g.fillRect(0, gy - 26, W, 4); g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.fillText('MARATHON ROUTE', 8, gy - 30); }
    } else if (loc === 'beach') {
      g.fillStyle = weather === 'storm' ? '#2f4f6f' : '#2f9fd8'; g.fillRect(0, gy - 40, W, 40);
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2;
      for (let i = 0; i < 5; i++) { g.beginPath(); const y = gy - 32 + i * 7; for (let x = 0; x <= W; x += 10) g.lineTo(x, y + Math.sin(x * 0.05 + clock * 2 + i) * 2); g.stroke(); }
      g.fillStyle = '#f2d38a'; g.fillRect(0, gy, W, H);
      g.fillStyle = '#a5763f'; g.fillRect(0, gy, W, 8);
      if (event === 'festival') { for (let i = 0; i < 12; i++) { g.fillStyle = SHIRTS[i % SHIRTS.length]; g.beginPath(); g.moveTo(i * W / 11, gy - 46); g.lineTo(i * W / 11 + 10, gy - 46); g.lineTo(i * W / 11 + 5, gy - 36); g.fill(); } }
    } else if (loc === 'mall') {
      g.fillStyle = '#f1e6d6'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#e2d2bc'; g.fillRect(0, 0, W, H * 0.12);
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,240,.9)'; g.beginPath(); g.arc(W * (0.08 + i * 0.17), H * 0.06, 8, 0, 7); g.fill(); }
      const shops = [['#e85d75', 'SHOES'], ['#4a90d9', 'BOOKS'], ['#5fae55', 'PLANTS'], ['#9c6ade', 'GAMES'], ['#f0a030', 'TOYS']];
      for (let i = 0; i < 5; i++) {
        const x = i * (W / 4.5) - 10, sw = W / 4.5 - 12;
        g.fillStyle = shops[i][0]; g.fillRect(x, gy - 96, sw, 20);
        g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.fillText(shops[i][1], x + 8, gy - 82);
        g.fillStyle = 'rgba(160,200,230,.55)'; g.fillRect(x, gy - 76, sw, 76);
        g.strokeStyle = '#b8a88e'; g.lineWidth = 2; g.strokeRect(x, gy - 76, sw, 76);
      }
      g.fillStyle = '#d9cbb5'; g.fillRect(0, gy, W, H);
      g.strokeStyle = '#c8b89e'; g.lineWidth = 1; for (let x = 0; x < W; x += 30) { g.beginPath(); g.moveTo(x, gy); g.lineTo(x - 20, H); g.stroke(); }
      g.fillStyle = '#3f8f3f'; g.beginPath(); g.arc(W * 0.06, gy - 10, 14, 0, 7); g.fill(); g.fillStyle = '#8a5a2b'; g.fillRect(W * 0.06 - 8, gy - 4, 16, 10);
    } else if (loc === 'airport') {
      g.fillStyle = '#dfe6ee'; g.fillRect(0, 0, W, H);
      const skyC = { sunny: '#7cc4ff', partly: '#9cc8ec', cloudy: '#b8c6d6', rain: '#7a869c', storm: '#4b5268' }[weather];
      g.fillStyle = skyC; g.fillRect(0, H * 0.1, W, gy - H * 0.1 - 30);
      const px = ((clock * 30) % (W + 200)) - 100;
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(px, H * 0.3, 40, 7, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(px - 5, H * 0.3); g.lineTo(px - 20, H * 0.3 - 18); g.lineTo(px + 6, H * 0.3); g.fill();
      g.fillStyle = '#9aa6b4'; for (let x = 0; x < W; x += W / 6) g.fillRect(x, H * 0.1, 6, gy - H * 0.1 - 30);
      if (weather === 'rain' || weather === 'storm') { g.strokeStyle = 'rgba(255,255,255,.4)'; g.beginPath(); for (const d of drops) { const x = d.x * W, y = H * 0.1 + d.y * (gy - H * 0.1 - 30); g.moveTo(x, y); g.lineTo(x - 2, y + 6); } g.stroke(); }
      g.fillStyle = '#2a3a55'; g.fillRect(W * 0.62, gy - 70, 110, 24); g.fillStyle = '#ffd23f'; g.font = 'bold 10px monospace'; g.fillText('GATE B12  ON TIME', W * 0.62 + 6, gy - 54);
      g.fillStyle = '#b9c2cc'; g.fillRect(0, gy - 30, W, 30);
      g.fillStyle = '#8c97a6'; g.fillRect(0, gy, W, H);
      g.fillStyle = '#7a8594'; for (let x = 0; x < W; x += 50) g.fillRect(x, gy, 25, H);
    } else {
      g.fillStyle = '#6b6b80'; g.beginPath(); g.ellipse(W / 2, gy, W * 0.62, 70, 0, Math.PI, 0); g.fill();
      g.fillStyle = '#56566a'; for (let i = 0; i < 4; i++) g.fillRect(W * 0.1, gy - 55 + i * 14, W * 0.8, 3);
      for (let i = 0; i < 4; i++) { const x = W * (0.12 + i * 0.25); g.fillStyle = '#ccc'; g.fillRect(x, gy - 95, 3, 40); g.fillStyle = gameday ? '#ffd23f' : '#888'; g.fillRect(x - 6, gy - 100, 15, 8); }
      if (gameday) { g.fillStyle = '#ff5a5a'; g.font = 'bold 12px sans-serif'; g.fillText('GAME DAY!', W / 2 - 34, gy - 72); }
      g.fillStyle = '#a8a8b8'; g.fillRect(0, gy, W, H);
    }
  }

  function stand() {
    g.save(); g.translate(W / 2, H * 0.74); g.scale(k, k);
    const cx = 0, gy = 0;
    const w = Math.min(140, W * 0.38 / k), h = 46;
    // poles + awning
    g.fillStyle = '#8a5a2b'; g.fillRect(cx - w / 2 + 4, gy - h - 46, 5, 46); g.fillRect(cx + w / 2 - 9, gy - h - 46, 5, 46);
    const ay = gy - h - 58;
    const stripes = 7;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? '#fff6d8' : '#ffd23f';
      g.beginPath(); const x0 = cx - w / 2 - 8 + i * (w + 16) / stripes, x1 = x0 + (w + 16) / stripes;
      g.moveTo(x0, ay); g.lineTo(x1, ay); g.lineTo(x1, ay + 16); g.quadraticCurveTo((x0 + x1) / 2, ay + 24, x0, ay + 16); g.fill();
    }
    // vendor
    g.fillStyle = '#5ec8ff'; g.fillRect(cx - 9, gy - h - 26, 18, 26);
    g.fillStyle = '#e8b48c'; g.beginPath(); g.arc(cx, gy - h - 32, 8, 0, 7); g.fill();
    g.fillStyle = '#ffd23f'; g.fillRect(cx - 9, gy - h - 42, 18, 5);
    // counter
    g.fillStyle = '#c98a4b'; g.fillRect(cx - w / 2, gy - h, w, h);
    g.fillStyle = '#a86e36'; for (let x = cx - w / 2 + 12; x < cx + w / 2; x += 16) g.fillRect(x, gy - h + 4, 2, h - 8);
    g.fillStyle = '#e0a868'; g.fillRect(cx - w / 2 - 4, gy - h - 6, w + 8, 7);
    // pitcher
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(cx + w / 2 - 34, gy - h - 26, 18, 20);
    if (!soldOut) { g.fillStyle = '#ffe14d'; g.fillRect(cx + w / 2 - 32, gy - h - 18, 14, 11); }
    if (cookieJar) {
      // glass cookie jar at the left end of the counter
      const jx = cx - w / 2 + 6 + (menuList.length > 1 ? menuList.length * 17 : 0), jy = gy - h - 6;
      g.fillStyle = 'rgba(220,240,255,.55)'; roundRect(jx, jy - 20, 18, 20, 4); g.fill();
      g.fillStyle = '#b97a3c'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(jx + 5 + (i % 2) * 8, jy - 5 - i * 5, 4, 0, 7); g.fill(); }
      g.fillStyle = '#5a3a1a'; g.fillRect(jx + 4, jy - 9, 1.5, 1.5); g.fillRect(jx + 12, jy - 14, 1.5, 1.5);
      g.fillStyle = '#9ad0ff'; g.fillRect(jx + 2, jy - 23, 14, 4);
    }
    if (menuList.length > 1) {
      g.font = '13px sans-serif'; g.textAlign = 'left';
      menuList.forEach((d, i) => g.fillText(DRINKS[d].icon, cx - w / 2 + 4 + i * 17, gy - h - 9));
    }
    // sign
    g.fillStyle = '#fff8e6'; roundRect(cx - 44, gy - h + 8, 88, 28, 6); g.fill();
    g.fillStyle = '#3a2600'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center';
    g.fillText('LEMONADE', cx, gy - h + 20);
    g.fillStyle = '#c0392b'; g.font = 'bold 12px sans-serif'; g.fillText('$' + price.toFixed(2), cx, gy - h + 33);
    if (soldOut) {
      g.save(); g.translate(cx, gy - h + 21); g.rotate(-0.12);
      g.fillStyle = '#d62f2f'; roundRect(-50, -11, 100, 22, 5); g.fill();
      g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.fillText('SOLD OUT', 0, 5);
      g.restore();
    }
    g.textAlign = 'left';
    g.restore();
  }

  function rivalStand() {
    if (!rival) return;
    g.save(); g.translate(W - 46 * k, H * 0.74); g.scale(k * 0.75, k * 0.75);
    g.fillStyle = '#555'; g.fillRect(-36, -150, 4, 104); g.fillRect(32, -150, 4, 104);
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#e8f4ff' : '#3a7bd5'; g.fillRect(-42 + i * 17, -96, 17, 14); }
    g.fillStyle = '#6b7c93'; g.fillRect(-40, -46, 80, 46);
    // the name board sits high on the poles so the crowd never covers it
    g.fillStyle = '#1d3d6b'; roundRect(-46, -168, 92, 36, 6); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center';
    g.fillText(rival.name.toUpperCase().slice(0, 15), 0, -153); g.fillStyle = '#ffd23f'; g.font = 'bold 13px sans-serif'; g.fillText('$' + rival.price.toFixed(2), 0, -138);
    g.textAlign = 'left'; g.restore();
  }

  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  function person(w) {
    const s = w.size * (w.kid ? 0.72 : 1);
    const x = w.x, y = w.y;
    const moving = w.state !== 'wait';
    const sw = moving ? Math.sin(w.phase) * 5 * s : 0;
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, y + 1, 9 * s, 3 * s, 0, 0, 7); g.fill();
    g.strokeStyle = w.pants; g.lineWidth = 4 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - 2 * s, y - 12 * s); g.lineTo(x - 2 * s + sw, y); g.moveTo(x + 2 * s, y - 12 * s); g.lineTo(x + 2 * s - sw, y); g.stroke();
    g.fillStyle = w.shirt; roundRect(x - 6 * s, y - 28 * s, 12 * s, 17 * s, 4 * s); g.fill();
    g.fillStyle = w.skin; g.beginPath(); g.arc(x, y - 33 * s, 6.5 * s, 0, 7); g.fill();
    g.fillStyle = w.hair; g.beginPath(); g.arc(x, y - 35 * s, 6.5 * s, Math.PI, 0); g.fill();
    if (w.state === 'leave' && w.ev.paid) { g.fillStyle = (DRINKS[w.ev.drink] || DRINKS.classic).color; g.fillRect(x + w.dir * 7 * s - 2, y - 24 * s, 5, 8); g.fillStyle = '#fff'; g.fillRect(x + w.dir * 7 * s - 2, y - 26 * s, 5, 2); }
  }

  function bubble(w) {
    if (w.bubble <= 0 || !w.ev.reason) return;
    const R = REASONS[w.ev.reason];
    const a = Math.min(1, w.bubble / 0.4);
    const txt = R.emoji + ' ' + R.text;
    g.font = 'bold 12px sans-serif';
    const tw = g.measureText(txt).width + 14;
    const bx = Math.max(4, Math.min(W - tw - 4, w.x - tw / 2)), by = w.y - 70 * w.size - (1.6 - w.bubble) * 8;
    g.globalAlpha = a;
    g.fillStyle = R.good ? '#f2fff2' : '#fff0f0'; roundRect(bx, by, tw, 22, 9); g.fill();
    g.strokeStyle = R.good ? '#5fd068' : '#ff6b6b'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#2a1f45'; g.fillText(txt, bx + 7, by + 15);
    g.globalAlpha = 1;
  }

  function draw(dayFrac) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const indoor = LOCATIONS[loc] && LOCATIONS[loc].indoor;
    if (!indoor) sky(dayFrac);
    backdrop();
    const sorted = walkers.slice().sort((a, b) => a.y - b.y);
    const behind = sorted.filter((w) => w.y < H * 0.74 + 4 * k), front = sorted.filter((w) => w.y >= H * 0.74 + 4 * k);
    behind.forEach(person);
    rivalStand();
    stand();
    front.forEach(person);
    for (const c of coins) { g.globalAlpha = Math.min(1, c.t * 2); g.fillStyle = '#5fd068'; g.font = 'bold 14px sans-serif'; g.fillText('+$', c.x - 8, c.y); g.globalAlpha = 1; }
    sorted.forEach(bubble);
    if (drops.length && !indoor) {
      g.strokeStyle = weather === 'storm' ? 'rgba(200,210,255,.55)' : 'rgba(220,230,255,.5)'; g.lineWidth = 1.2;
      g.beginPath(); for (const d of drops) { const x = d.x * W, y = d.y * H; g.moveTo(x, y); g.lineTo(x - 3, y + 9); } g.stroke();
    }
    if (temp >= 95 && weather === 'sunny' && !indoor) { g.fillStyle = `rgba(255,120,40,${0.06 + Math.sin(clock * 3) * 0.03})`; g.fillRect(0, 0, W, H); }
    if (flash > 0 && !indoor) { g.fillStyle = `rgba(255,255,255,${flash * 0.5})`; g.fillRect(0, 0, W, H); }
  }

  resize();
  return { resize, setup, spawn, update, draw, setSoldOut(v) { soldOut = v; }, get walkers() { return walkers.length; } };
}

// Small idle stand for the title screen
export function drawTitleArt(canvas) {
  const sc = createScene(canvas);
  sc.setup({ loc: 'corner', weather: 'sunny', temp: 84, price: 1, gameday: false, event: null });
  return sc;
}

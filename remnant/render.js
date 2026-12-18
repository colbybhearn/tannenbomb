// REMNANT — 2D scene rendering
'use strict';

let cv, ctx, W = 0, H = 0, people = [], stars = [], houseSeeds = [];
const SLOTS = [];

// tech -> landmark drawn in the settlement
const BUILDINGS = {
  altar: 'altar', tabernacle: 'tabernacle', temple: 'temple', granary: 'granary', castle: 'castle',
  astronomy: 'observatory', radiotele: 'dish', hospitals: 'hospital', industry: 'factory', electricity: 'pylon',
  fission: 'reactor', rocketry: 'launchpad', army: 'barracks', tanks: 'tank', arsenal: 'silo',
  shelters: 'bunker', undercity: 'bunker', biodomes: 'dome', hydroponics: 'greenhouse', universities: 'university',
  biolab: 'lab', missiledef: 'missile', seismo: 'seismo', medicine: 'healer', sanitation: 'aqueduct',
  fusion: 'fusion', ark: 'arkyard', warriors: 'barracks', irrigation: 'field', agri: 'field', husbandry: 'pen',
  deepvault: 'bunker', computers: 'datacenter', airforce: 'hangar', orbdef: 'missile', germ: 'lab',
};

function initScene() {
  cv = document.getElementById('scene');
  ctx = cv.getContext('2d');
  resize();
  window.onresize = resize;
  stars = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random() * 0.6, s: Math.random() * 1.4 + 0.3, tw: Math.random() * 6 }));
  houseSeeds = Array.from({ length: 60 }, (_, i) => ({ x: (i + 0.5) / 60 + (Math.random() - 0.5) * 0.008, h: Math.random(), w: Math.random() }));
  // building slots, from the center outward
  SLOTS.length = 0;
  const n = 30;
  for (let i = 0; i < n; i++) {
    const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
    SLOTS.push(0.5 + k * 0.031 + (Math.random() - 0.5) * 0.006);
  }
  people = Array.from({ length: 70 }, () => ({ x: Math.random(), v: (Math.random() * 0.02 + 0.006) * (Math.random() < 0.5 ? -1 : 1), y: Math.random(), ph: Math.random() * 6 }));
  if (S) { S.layout = []; for (const id of S.done) addBuilding(id); }
}

function resize() {
  const r = cv.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  W = r.width; H = r.height;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function addBuilding(id) {
  const type = BUILDINGS[id];
  if (!type || !S || S.layout.some(b => b.type === type && type !== 'bunker' && type !== 'barracks')) return;
  const used = new Set(S.layout.map(b => b.slot));
  let slot = SLOTS.findIndex((_, i) => !used.has(i) && i > 1);
  if (slot < 0) return;
  S.layout.push({ id, type, slot, x: SLOTS[slot], born: performance.now() });
}

function fxExplosion(x, y, color, n) {
  if (!S) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = Math.random() * 160 + 30;
    S.fx.push({ x: x * W, y: y * H, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 1 + Math.random(), max: 2, color, r: Math.random() * 3 + 1 });
  }
  S.fx.push({ flash: 1, x: x * W, y: y * H, color });
}

// ---------- helpers ----------
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c1, c2, t) {
  const p = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return '#' + a.map((v, i) => Math.round(lerp(v, b[i], Math.max(0, Math.min(1, t)))).toString(16).padStart(2, '0')).join('');
}
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function tri(x1, y1, x2, y2, x3, y3, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.fill(); }
function circ(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }

// ---------- main draw ----------
function drawScene(now, dt) {
  if (!ctx || !W) return;
  const T = S.t / DURATION;
  const tsec = now / 1000;
  ctx.save();
  if (S.shake > 0) { ctx.translate((Math.random() - 0.5) * 10 * S.shake, (Math.random() - 0.5) * 6 * S.shake); S.shake = Math.max(0, S.shake - dt); }

  const ground = H * 0.78;
  // day/night: 48s cycle
  const day = (Math.sin((S.t / 48) * Math.PI * 2 - Math.PI / 2) + 1) / 2; // 0 night .. 1 noon
  const light = 0.25 + 0.75 * day;
  const doomT = Math.max(0, (T - 0.55) / 0.45); // ominous last 45%
  const top = mix(mix('#0b1026', '#3a7bd5', light), '#2a0608', doomT * 0.75);
  const bot = mix(mix('#1c2140', '#f6c38b', light * 0.9), '#5a1a0a', doomT * 0.7);
  const g = ctx.createLinearGradient(0, 0, 0, ground);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, ground + 10);

  // stars
  const starA = Math.max(0, 1 - light * 1.4) + doomT * 0.2;
  for (const s of stars) { ctx.globalAlpha = starA * (0.5 + 0.5 * Math.sin(tsec * 2 + s.tw)); circ(s.x * W, s.y * ground, s.s, '#fff'); }
  ctx.globalAlpha = 1;

  // sun / moon
  const ang = (S.t / 48) * Math.PI * 2;
  const sx = W * 0.5 - Math.sin(ang) * W * 0.42, sy = ground - Math.cos(ang) * -1 * 0 - (day) * ground * 0.75 - 10;
  circ(sx, sy, 16, mix('#fff2b0', '#ff5a3c', doomT));
  const mx = W * 0.5 + Math.sin(ang) * W * 0.42, my = ground - (1 - day) * ground * 0.7 - 10;
  circ(mx, my, 10, '#e8ecf5'); circ(mx + 4, my - 2, 9, mix(top, bot, 0.3));
  if (researched('moonbase')) { circ(mx - 3, my + 3, 1.5, '#7ff'); }

  drawOmens(T, ground, tsec);
  drawSkyTech(ground, tsec);

  // far mountains (one is a volcano)
  ctx.fillStyle = mix(mix('#1a2238', '#5b6f8e', light), '#2a1010', doomT * 0.6);
  ctx.beginPath(); ctx.moveTo(0, ground);
  const peaks = [[0, 0.6], [0.08, 0.42], [0.18, 0.55], [0.27, 0.36], [0.33, 0.52], [0.45, 0.47], [0.56, 0.58], [0.66, 0.4], [0.72, 0.31], [0.76, 0.31], [0.82, 0.45], [0.92, 0.5], [1, 0.44]];
  for (const [px, py] of peaks) ctx.lineTo(px * W, ground * py + ground * 0.12);
  ctx.lineTo(W, ground); ctx.fill();
  if (S.doom === 'D' && T > 0.35) { // volcano smoke on the flat-topped peak
    const k = (T - 0.35) / 0.65;
    for (let i = 0; i < 8; i++) {
      const p = (tsec * 0.15 + i / 8) % 1;
      ctx.globalAlpha = (1 - p) * 0.5 * k;
      circ(W * 0.74 + Math.sin(i * 3 + tsec) * 10 * p, ground * 0.43 - p * 120 * k, 8 + p * 26 * k, '#3a3030');
    }
    ctx.globalAlpha = k * (0.4 + 0.3 * Math.sin(tsec * 3)); circ(W * 0.74, ground * 0.43, 6, '#ff6a00'); ctx.globalAlpha = 1;
  }
  // hills
  ctx.fillStyle = mix(mix('#14301c', '#3f7a3a', light), '#2b1a0c', doomT * 0.5);
  ctx.beginPath(); ctx.moveTo(0, ground);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, ground - 18 - Math.sin(x / 90) * 10 - Math.sin(x / 37) * 4);
  ctx.lineTo(W, ground); ctx.fill();

  drawHousing(ground, light, tsec);
  for (const b of S.layout) drawBuilding(b, ground, light, tsec, now);
  drawWalls(ground, light);

  // ground
  ctx.fillStyle = mix(mix('#1d2a14', '#6b8a3e', light), '#2a1a0e', doomT * 0.6);
  ctx.fillRect(-10, ground, W + 20, H - ground + 10);
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(-10, ground, W + 20, 3);

  // central fire (always)
  drawFire(W * 0.5, ground + 4, tsec, era() >= 4 ? 0.6 : 1);
  if (!researched('huts')) drawFire(W * 0.3, ground + 6, tsec + 1, 0.7);

  drawPeople(ground, dt, tsec);
  drawFx(dt);
  if (S.shieldOn || has('shield')) {
    ctx.globalAlpha = 0.12 + 0.05 * Math.sin(tsec * 2);
    ctx.strokeStyle = '#7fd7ff'; ctx.lineWidth = 3; ctx.fillStyle = '#7fd7ff';
    ctx.beginPath(); ctx.ellipse(W / 2, ground, W * 0.48, ground * 0.75, 0, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (S.ending) drawEnding(now, ground);
  ctx.restore();

  // night/doom vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(${Math.round(40 + 60 * doomT)},0,0,${0.25 + doomT * 0.35})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

function drawFire(x, y, t, s) {
  for (let i = 0; i < 3; i++) {
    const f = Math.sin(t * 12 + i * 2) * 2;
    tri(x - 6 * s + i * 2, y, x + 6 * s - i * 2, y, x + f, y - (14 - i * 4) * s - Math.abs(f), ['#ff5a1f', '#ffa41f', '#ffe27a'][i]);
  }
  rect(x - 7 * s, y, 14 * s, 2, '#4a2c16');
}

function housingStyle() {
  if (researched('fusion')) return 6;
  if (researched('computers')) return 5;
  if (researched('electricity')) return 4;
  if (researched('industry')) return 3;
  if (researched('masonry')) return 2;
  if (researched('huts')) return 1;
  return 0;
}

function drawHousing(ground, light, t) {
  const style = housingStyle();
  const n = Math.round(Math.min(style >= 4 ? 30 : 58, 5 + Math.log2(Math.max(1, S.pop / 250)) * 5.2));
  const lit = light < 0.6;
  const order = houseSeeds.map((h, i) => i).sort((a, b) => Math.abs(houseSeeds[a].x - 0.5) - Math.abs(houseSeeds[b].x - 0.5)).slice(0, n);
  for (const i of order) {
    const hs = houseSeeds[i], x = hs.x * W, base = ground - 2;
    const win = lit ? '#ffd46b' : 'rgba(30,40,60,0.7)';
    switch (style) {
      case 0: tri(x - 9, base, x + 9, base, x, base - 15 - hs.h * 4, mix('#8a6a44', '#c9a26b', light)); tri(x - 2, base, x + 2, base, x, base - 7, '#2a1c10'); break;
      case 1: rect(x - 8, base - 11, 16, 11, mix('#6b4a2e', '#b78552', light)); tri(x - 10, base - 11, x + 10, base - 11, x, base - 19, mix('#5a4020', '#c8a050', light)); rect(x - 2, base - 6, 4, 6, '#2a1c10'); break;
      case 2: rect(x - 9, base - 16, 18, 16, mix('#555', '#bdb5a5', light)); tri(x - 11, base - 16, x + 11, base - 16, x, base - 25, mix('#5a2a1a', '#a84a2a', light)); rect(x - 3, base - 9, 4, 5, win); break;
      case 3: { const h = 22 + hs.h * 14; rect(x - 8, base - h, 16, h, mix('#4a2a20', '#a4553a', light)); for (let y = base - h + 4; y < base - 5; y += 7) rect(x - 5, y, 3, 3, win), rect(x + 2, y, 3, 3, win); break; }
      case 4: case 5: { const h = (style === 4 ? 28 : 38) + hs.h * (style === 4 ? 26 : 48); const w = 12 + hs.w * 8;
        rect(x - w / 2, base - h, w, h, mix('#1e2430', style === 5 ? '#7d93ad' : '#6b7280', light));
        for (let y = base - h + 4; y < base - 4; y += 6) for (let xx = x - w / 2 + 3; xx < x + w / 2 - 3; xx += 5) if ((xx * 7 + y * 3 + i) % 5 > 1) rect(xx, y, 2, 3, win);
        break; }
      case 6: { const h = 48 + hs.h * 62; const w = 10 + hs.w * 8;
        ctx.fillStyle = mix('#1a2a3a', '#a8d8f0', light); ctx.beginPath(); ctx.moveTo(x - w / 2, base); ctx.lineTo(x - w / 4, base - h); ctx.lineTo(x + w / 4, base - h); ctx.lineTo(x + w / 2, base); ctx.fill();
        rect(x - 1, base - h - 8, 2, 8, '#bff'); circ(x, base - h - 8, 2, `hsl(${(t * 60 + i * 30) % 360},90%,70%)`); break; }
    }
  }
}

function drawWalls(ground, light) {
  if (researched('walls')) {
    const c = mix('#555', '#a59d8a', light), dmg = S.damaged.has('walls');
    for (const side of [0.04, 0.96]) { rect(side * W - 8, ground - 34, 16, 34, c); for (let i = 0; i < 3; i++) rect(side * W - 8 + i * 6, ground - 40, 4, 6, c); }
    if (!dmg) { rect(0, ground - 14, W * 0.04, 14, c); rect(W * 0.96, ground - 14, W * 0.04, 14, c); }
  } else if (researched('palisade')) {
    for (const side of [0.035, 0.965]) for (let i = -3; i <= 3; i++) tri(side * W + i * 5 - 2, ground, side * W + i * 5 + 2, ground, side * W + i * 5, ground - 18, mix('#3a2a18', '#8a6a3a', light));
  }
}

function drawBuilding(b, ground, light, t, now) {
  const x = b.x * W, y = ground - 2, dmg = S.damaged.has(b.id);
  const grow = Math.min(1, (now - b.born) / 900);
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, grow); ctx.translate(-x, -y);
  const stone = mix('#4a4a52', '#cfc8b8', light), dark = mix('#1a1a20', '#555', light), win = light < 0.6 ? '#ffd46b' : '#334';
  switch (b.type) {
    case 'altar': rect(x - 10, y - 10, 20, 10, stone); drawFire(x, y - 10, t, 0.6); break;
    case 'tabernacle': rect(x - 18, y - 6, 36, 6, '#d8d0b0'); rect(x - 8, y - 18, 16, 12, '#e8e0c8'); tri(x - 10, y - 18, x + 10, y - 18, x, y - 26, '#8a3a6a'); break;
    case 'temple': rect(x - 22, y - 6, 44, 6, stone); for (let i = 0; i < 5; i++) rect(x - 18 + i * 8, y - 30, 4, 24, stone); tri(x - 24, y - 30, x + 24, y - 30, x, y - 42, stone); circ(x, y - 46, 3, '#ffd76a'); break;
    case 'granary': rect(x - 9, y - 18, 18, 18, mix('#6a5030', '#c8a060', light)); ctx.fillStyle = mix('#6a5030', '#d8b070', light); ctx.beginPath(); ctx.arc(x, y - 18, 9, Math.PI, 0); ctx.fill(); break;
    case 'castle': rect(x - 22, y - 30, 44, 30, stone); for (let i = 0; i < 6; i++) rect(x - 22 + i * 8, y - 36, 5, 6, stone); rect(x - 28, y - 44, 10, 44, stone); rect(x + 18, y - 44, 10, 44, stone); rect(x - 5, y - 14, 10, 14, dark); break;
    case 'observatory': rect(x - 9, y - 16, 18, 16, stone); ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(x, y - 16, 10, Math.PI, 0); ctx.fill(); rect(x - 1, y - 26, 3, 10, dark); break;
    case 'dish': rect(x - 2, y - 22, 4, 22, '#999'); ctx.strokeStyle = '#ddd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y - 30, 16, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); circ(x, y - 22, 2, '#f55'); break;
    case 'hospital': rect(x - 16, y - 28, 32, 28, '#e8eef2'); rect(x - 2.5, y - 24, 5, 13, '#2a7de1'); rect(x - 6.5, y - 20, 13, 5, '#2a7de1'); break;
    case 'healer': rect(x - 7, y - 10, 14, 10, mix('#4a6a3a', '#8ab070', light)); tri(x - 9, y - 10, x + 9, y - 10, x, y - 18, mix('#3a5a2a', '#6a9050', light)); break;
    case 'factory': rect(x - 18, y - 20, 36, 20, mix('#3a2a24', '#8a5040', light)); rect(x + 8, y - 44, 6, 24, dark); rect(x - 6, y - 36, 5, 16, dark);
      for (let i = 0; i < 4; i++) { const p = (t * 0.3 + i / 4) % 1; ctx.globalAlpha = (1 - p) * 0.5; circ(x + 11 + p * 20, y - 46 - p * 40, 4 + p * 10, '#777'); } ctx.globalAlpha = 1; break;
    case 'pylon': ctx.strokeStyle = '#888'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x, y - 40); ctx.lineTo(x + 8, y); ctx.moveTo(x - 10, y - 30); ctx.lineTo(x + 10, y - 30); ctx.stroke(); break;
    case 'reactor': ctx.fillStyle = '#bbb'; ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.quadraticCurveTo(x - 6, y - 22, x - 12, y - 40); ctx.lineTo(x + 12, y - 40); ctx.quadraticCurveTo(x + 6, y - 22, x + 16, y); ctx.fill();
      for (let i = 0; i < 3; i++) { const p = (t * 0.25 + i / 3) % 1; ctx.globalAlpha = (1 - p) * 0.6; circ(x + p * 8, y - 44 - p * 30, 8 + p * 10, '#eee'); } ctx.globalAlpha = 1; break;
    case 'launchpad': rect(x - 14, y - 4, 28, 4, '#555'); rect(x + 8, y - 56, 3, 52, '#777');
      if (!S.arkLaunched && !dmg) { rect(x - 4, y - 50, 8, 46, '#eee'); tri(x - 4, y - 50, x + 4, y - 50, x, y - 60, '#e33'); tri(x - 4, y - 8, x - 9, y - 4, x - 4, y - 18, '#e33'); tri(x + 4, y - 8, x + 9, y - 4, x + 4, y - 18, '#e33'); } break;
    case 'barracks': rect(x - 14, y - 12, 28, 12, mix('#3a4030', '#7a8060', light)); rect(x - 1, y - 26, 2, 14, '#777'); rect(x + 1, y - 26, 9, 6, '#c33'); break;
    case 'tank': rect(x - 12, y - 8, 24, 8, '#4a5a30'); rect(x - 6, y - 14, 12, 6, '#5a6a3a'); rect(x + 6, y - 12, 14, 2, '#3a4a20'); break;
    case 'silo': circ(x, y, 10, '#666'); rect(x - 3, y - 30, 6, 30, '#ccc'); tri(x - 3, y - 30, x + 3, y - 30, x, y - 38, '#888'); break;
    case 'bunker': rect(x - 12, y - 6, 24, 6, '#5a5a5a'); circ(x, y - 6, 6, '#777'); rect(x - 2, y - 14, 4, 4, '#ffcc33'); break;
    case 'dome': ctx.globalAlpha = 0.55; ctx.fillStyle = '#9fe8ff'; ctx.beginPath(); ctx.arc(x, y, 22, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1; circ(x - 6, y - 6, 4, '#3a3'); circ(x + 7, y - 8, 5, '#3a3'); break;
    case 'greenhouse': rect(x - 14, y - 12, 28, 12, 'rgba(160,240,200,0.6)'); for (let i = -10; i <= 10; i += 5) circ(x + i, y - 4, 2, '#2c2'); break;
    case 'university': rect(x - 18, y - 22, 36, 22, stone); tri(x - 20, y - 22, x + 20, y - 22, x, y - 32, stone); rect(x - 2, y - 46, 4, 14, stone); circ(x, y - 46, 4, stone); for (let i = 0; i < 4; i++) rect(x - 14 + i * 8, y - 18, 3, 6, win); break;
    case 'lab': rect(x - 12, y - 18, 24, 18, '#dfe7ea'); rect(x - 8, y - 14, 16, 4, '#5fe0a0'); break;
    case 'missile': rect(x - 3, y - 34, 6, 34, '#ddd'); tri(x - 3, y - 34, x + 3, y - 34, x, y - 42, '#e33'); rect(x - 10, y - 4, 20, 4, '#555'); break;
    case 'seismo': rect(x - 2, y - 26, 4, 26, '#888'); ctx.strokeStyle = '#5fb4ff'; ctx.beginPath(); for (let i = 0; i < 16; i++) ctx.lineTo(x - 8 + i, y - 30 + Math.sin(i + t * 9) * 3); ctx.stroke(); break;
    case 'aqueduct': for (let i = 0; i < 4; i++) { rect(x - 20 + i * 11, y - 20, 4, 20, stone); } rect(x - 22, y - 24, 44, 4, stone); break;
    case 'fusion': circ(x, y - 18, 16, '#3a4a6a'); circ(x, y - 18, 8 + Math.sin(t * 6) * 2, '#bdf'); rect(x - 16, y - 4, 32, 4, '#556'); break;
    case 'arkyard': rect(x - 20, y - 70, 3, 70, '#777'); rect(x + 17, y - 70, 3, 70, '#777'); rect(x - 20, y - 70, 40, 3, '#777');
      if (!S.arkLaunched) { rect(x - 8, y - 62, 16, 58, researched('launch') && !S.damaged.has('launch') ? '#eef' : '#99a'); tri(x - 8, y - 62, x + 8, y - 62, x, y - 76, '#aab'); } break;
    case 'field': for (let i = -3; i <= 3; i++) rect(x + i * 5 - 1, y - 6 - (i % 2) * 2, 2, 6 + (i % 2) * 2, mix('#4a6a1a', '#d8c040', light)); break;
    case 'pen': ctx.strokeStyle = '#7a5a3a'; ctx.strokeRect(x - 12, y - 8, 24, 8); circ(x - 4, y - 4, 3, '#eee'); circ(x + 5, y - 4, 3, '#a86'); break;
    case 'datacenter': rect(x - 14, y - 18, 28, 18, '#2a3240'); for (let i = 0; i < 6; i++) circ(x - 10 + i * 4, y - 10, 1, Math.sin(t * 8 + i) > 0 ? '#4f4' : '#060'); break;
    case 'hangar': ctx.fillStyle = '#666'; ctx.beginPath(); ctx.arc(x, y, 16, Math.PI, 0); ctx.fill(); break;
  }
  ctx.restore();
  if (dmg) { // rubble & smoke
    ctx.globalAlpha = 0.7;
    for (let i = 0; i < 3; i++) { const p = (t * 0.4 + i / 3) % 1; circ(x + Math.sin(i * 5) * 6, y - 20 - p * 40, 5 + p * 10, '#222'); }
    ctx.globalAlpha = 1;
    for (let i = -2; i <= 2; i++) rect(x + i * 6 - 3, y - 4 - Math.abs(i) % 2 * 2, 6, 4, '#553');
  }
}

function drawSkyTech(ground, t) {
  if (researched('satellites')) for (let i = 0; i < 3; i++) {
    const p = ((t * 0.04 + i / 3) % 1); circ(p * W, ground * (0.12 + i * 0.05), 1.6, '#cfe');
  }
  if (researched('station')) {
    const x = ((t * 0.02) % 1.2 - 0.1) * W, y = ground * 0.16;
    rect(x - 10, y - 1, 20, 2, '#9ab'); rect(x - 3, y - 3, 6, 6, '#dde'); rect(x - 16, y - 4, 5, 8, '#36a'); rect(x + 11, y - 4, 5, 8, '#36a');
  }
  if (researched('orbdef')) for (let i = 0; i < 2; i++) { const x = ((t * 0.03 + i * 0.5) % 1) * W; tri(x - 5, ground * 0.24, x + 5, ground * 0.24, x, ground * 0.24 - 6, '#f66'); }
  if (S.arkLaunched) { // the Ark climbing away
    const age = Math.min(1, (S.t - (S.arkT || (S.arkT = S.t))) / 40);
    const x = W * (0.5 + age * 0.3), y = ground * (0.6 - age * 0.55), s = 1 - age * 0.8;
    rect(x - 3 * s, y - 10 * s, 6 * s, 20 * s, '#eef');
    tri(x - 3 * s, y + 10 * s, x + 3 * s, y + 10 * s, x, y + (16 + Math.random() * 8) * s, '#7cf');
  }
}

function drawOmens(T, ground, t) {
  // the doom grows visible near the end (more strongly once the omens begin)
  const k = Math.max(0, (T - 0.4) / 0.6);
  if (k <= 0) return;
  if (S.doom === 'C') {
    const x = W * (0.85 - k * 0.1), y = ground * (0.1 + k * 0.05), r = 1 + k * k * 10;
    const g = ctx.createLinearGradient(x, y, x + 40 + k * 120, y - 20 - k * 60);
    g.addColorStop(0, `rgba(255,220,150,${0.3 + k * 0.5})`); g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.strokeStyle = g; ctx.lineWidth = r * 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 + k * 120, y - 20 - k * 60); ctx.stroke();
    circ(x, y, r, '#ffe7b0');
  } else if (S.doom === 'A') {
    for (let i = 0; i < Math.ceil(k * 5); i++) {
      const x = W * (0.15 + i * 0.17) + Math.sin(t * 0.7 + i) * 20, y = ground * (0.08 + 0.04 * Math.sin(t + i)) ;
      ctx.globalAlpha = Math.min(1, k * 1.5) * (0.5 + 0.5 * Math.sin(t * 3 + i));
      circ(x, y, 1.5 + k * 2, '#d9a0ff');
    }
    ctx.globalAlpha = 1;
  } else if (S.doom === 'V') {
    ctx.globalAlpha = k * 0.18; ctx.fillStyle = '#7dff9a'; ctx.fillRect(0, ground * 0.6, W, ground * 0.4); ctx.globalAlpha = 1;
  } else if (S.doom === 'D') {
    ctx.globalAlpha = k * 0.25; ctx.fillStyle = '#3a2a2a'; ctx.fillRect(0, 0, W, ground); ctx.globalAlpha = 1;
  }
}

function drawPeople(ground, dt, t) {
  const n = Math.round(Math.min(70, 4 + Math.log2(Math.max(1, S.pop / 100)) * 5));
  const style = housingStyle();
  for (let i = 0; i < n; i++) {
    const p = people[i];
    if (!S.paused && !S.ending) p.x += p.v * dt * (S.fear > 70 ? 2 : 1);
    if (p.x < 0.05 || p.x > 0.95) p.v *= -1;
    const x = p.x * W, y = ground + 6 + p.y * (H - ground - 14);
    const bob = Math.abs(Math.sin(t * 8 + p.ph)) * 1.5;
    const col = ['#c9a26b', '#a86a3a', '#7a5ac8', '#555', '#3a6aa8', '#d0d0d0', '#8fe'][style];
    rect(x - 1.5, y - 7 - bob, 3, 6, col);
    circ(x, y - 9 - bob, 1.8, '#e8c8a0');
  }
}

function drawFx(dt) {
  for (let i = S.fx.length - 1; i >= 0; i--) {
    const f = S.fx[i];
    if (f.flash !== undefined) {
      ctx.globalAlpha = f.flash * 0.6; circ(f.x, f.y, 60 * (1.5 - f.flash), f.color); ctx.globalAlpha = 1;
      f.flash -= dt * 1.5; if (f.flash <= 0) S.fx.splice(i, 1); continue;
    }
    f.life -= dt; f.vy += 160 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
    ctx.globalAlpha = Math.max(0, f.life / f.max); circ(f.x, f.y, f.r, f.color); ctx.globalAlpha = 1;
    if (f.life <= 0) S.fx.splice(i, 1);
  }
}

function drawEnding(now, ground) {
  const e = (now - S.ending.start) / 1000; // 0..7
  const survived = S.result && S.result.total >= TARGET;
  if (S.doom === 'C') {
    const k = Math.min(1, e / 2.5);
    const x = lerp(W * 0.9, W * 0.45, k), y = lerp(-40, ground, k);
    if (e < 2.5) {
      ctx.strokeStyle = 'rgba(255,200,120,0.7)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 140, y - 160); ctx.stroke();
      circ(x, y, 14 + k * 20, '#ffe0a0');
    } else {
      const f = e - 2.5;
      ctx.globalAlpha = Math.max(0, 1 - f / 3); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,160,80,0.8)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(W * 0.45, ground, f * 300, f * 80, 0, Math.PI, 0); ctx.stroke();
      if (f < 0.2) S.shake = 2;
    }
  } else if (S.doom === 'A') {
    for (let i = 0; i < 5; i++) {
      const x = W * (0.12 + i * 0.19), y = Math.min(ground * 0.3, -30 + e * 60);
      ctx.fillStyle = '#556'; ctx.beginPath(); ctx.ellipse(x, y, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
      circ(x, y - 6, 12, '#99a');
      if (e > 2) { ctx.globalAlpha = 0.25 + 0.15 * Math.sin(now / 80 + i); tri(x - 6, y + 6, x + 6, y + 6, x + 40, ground, '#c77dff'); tri(x - 6, y + 6, x - 40, ground, x + 40, ground, '#c77dff'); ctx.globalAlpha = 1; }
    }
  } else if (S.doom === 'V') {
    ctx.globalAlpha = Math.min(0.7, e / 6); ctx.fillStyle = '#4a7a50'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    for (let i = 0; i < 40; i++) { ctx.globalAlpha = 0.3; circ((i * 97 + now / 20) % W, ground - (i * 13) % 120, 20, '#7dff9a'); }
    ctx.globalAlpha = 1;
  } else {
    S.shake = Math.max(S.shake, 1.5);
    ctx.globalAlpha = Math.min(1, e / 3);
    for (let i = 0; i < 30; i++) { const p = ((now / 1000) * 0.4 + i / 30) % 1; circ(W * 0.74 + Math.sin(i) * 60 * p, ground * 0.43 - p * ground * 0.6, 10 + p * 50, '#2a1a1a'); }
    ctx.fillStyle = 'rgba(255,90,0,0.35)'; ctx.fillRect(0, ground - 4, W, H);
    ctx.strokeStyle = '#ff5a00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, ground + 20);
    for (let x = 0; x < W; x += 30) ctx.lineTo(x, ground + 10 + Math.sin(x) * 10); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (e > 5) { // fade to black, then dawn if survived
    ctx.globalAlpha = Math.min(1, (e - 5) / 1.5); ctx.fillStyle = survived ? '#1a1830' : '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }
}

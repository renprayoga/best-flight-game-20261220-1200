// KITEFALL HARBOR — a dawn mail-run over a volcanic archipelago.
// One dependency-free canvas game: pseudo-3D painter projection, a low-poly
// heightfield sea/island world, chase + cockpit cameras, a ring course that
// ends in a runway landing, procedural engine/wind/chime audio, no network.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 720, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize); resize();

// ---------- deterministic scatter ----------
let seed = 20261220;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function angNorm(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }

// ---------- world: islands, volcano, runway, ring course ----------
const ISLANDS = [
  { x: 0, z: -350, rx: 680, rz: 980, h: 46, kind: 'home' },
  { x: 1520, z: 60, rx: 640, rz: 540, h: 38, kind: 'town' },
  { x: 900, z: -1050, rx: 720, rz: 620, h: 60, kind: 'volcano' },
  { x: -900, z: -380, rx: 640, rz: 720, h: 52, kind: 'terraces' },
  { x: -350, z: 1350, rx: 520, rz: 380, h: 30, kind: 'isle' },
  { x: 1150, z: 1250, rx: 560, rz: 420, h: 34, kind: 'isle' },
  { x: -1650, z: 650, rx: 480, rz: 420, h: 28, kind: 'isle' },
  { x: 300, z: -1850, rx: 700, rz: 460, h: 36, kind: 'isle' },
];
const VOLCANO = { x: 1020, z: -1120, r: 520, h: 430 };
const RUNWAY = { x: 0, z0: -880, z1: 60, w: 48, y: 14 };
const RINGS = [
  { x: 0, y: 150, z: 560, r: 58, name: 'North Gate' },
  { x: 560, y: 190, z: 1180, r: 58, name: 'Twin Islets' },
  { x: 1300, y: 240, z: 880, r: 56, name: 'Harbor High' },
  { x: 1540, y: 170, z: 60, r: 56, name: 'Lantern Town' },
  { x: 980, y: 300, z: -620, r: 56, name: 'Ash Shoulder' },
  { x: 180, y: 230, z: -1250, r: 58, name: 'South Reef' },
  { x: -820, y: 180, z: -820, r: 58, name: 'Terrace Steps' },
  { x: -680, y: 140, z: 220, r: 58, name: 'Homeward' },
];

function heightAt(x, z) {
  let h = -6;
  for (const isl of ISLANDS) {
    const dx = (x - isl.x) / isl.rx, dz = (z - isl.z) / isl.rz;
    const d = dx * dx + dz * dz;
    if (d < 1) h = Math.max(h, isl.h * Math.pow(1 - d, 1.35) + 4 * Math.sin(x * 0.01) * Math.cos(z * 0.013));
  }
  const vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  if (vd < VOLCANO.r) h = Math.max(h, VOLCANO.h * Math.pow(1 - vd / VOLCANO.r, 1.25));
  // Flatten the home plateau so the runway sits on honest ground.
  if (Math.abs(x) < 190 && z > RUNWAY.z0 - 160 && z < RUNWAY.z1 + 220) {
    const t = clamp(1 - Math.max(0, Math.abs(x) - 90) / 100, 0, 1);
    h = lerp(h, RUNWAY.y - 2, t * 0.92);
  }
  return h;
}
function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) < RUNWAY.w / 2 + 6 && z > RUNWAY.z0 - 10 && z < RUNWAY.z1 + 10;
}

// Scatter: palms/pines, town houses, boats, clouds, lamps. Seeded, so every
// visit (and every screenshot) shows the same harbour.
const TREES = [], HOUSES = [], BOATS = [], CLOUDS = [], LAMPS = [];
for (let i = 0; i < 900 && TREES.length < 340; i++) {
  const isl = ISLANDS[Math.floor(rnd() * ISLANDS.length)];
  const a = rnd() * TAU, rr = Math.sqrt(rnd()) * 0.86;
  const x = isl.x + Math.cos(a) * isl.rx * rr, z = isl.z + Math.sin(a) * isl.rz * rr;
  const y = heightAt(x, z);
  if (y < 7 || y > 210 || onRunway(x, z) || (Math.abs(x) < 150 && z > -1050 && z < 300)) continue;
  if (isl.kind === 'town' && Math.hypot(x - 1520, z - 60) < 330) continue;
  TREES.push({ x, z, y, s: 13 + rnd() * 17, palm: y < 34, hue: rnd() });
}
for (let i = 0; i < 130; i++) {
  const a = rnd() * TAU, rr = Math.sqrt(rnd());
  const x = 1520 + Math.cos(a) * 360 * rr, z = 60 + Math.sin(a) * 300 * rr;
  const y = heightAt(x, z); if (y < 6) continue;
  HOUSES.push({ x, z, y, w: 26 + rnd() * 30, h: 20 + rnd() * 46, c: ['#ffd9a0', '#ffb59e', '#fff3d6', '#a8d8ea', '#f6c6d8'][i % 5], roof: ['#c75146', '#8c4a3f', '#31556e'][i % 3] });
}
for (let i = 0; i < 46; i++) {
  const x = -1900 + rnd() * 3800, z = -2100 + rnd() * 3600;
  if (heightAt(x, z) > 0) continue;
  BOATS.push({ x, z, a: rnd() * TAU, c: ['#ff6b5e', '#ffd166', '#f4f1de'][i % 3] });
}
for (let i = 0; i < 42; i++) {
  CLOUDS.push({ x: -2400 + rnd() * 4800, y: 520 + rnd() * 280, z: -2400 + rnd() * 4800, s: 85 + rnd() * 150 });
}
for (let z = RUNWAY.z0 + 30; z < RUNWAY.z1; z += 78) {
  LAMPS.push({ x: RUNWAY.x - RUNWAY.w / 2 - 9, z }, { x: RUNWAY.x + RUNWAY.w / 2 + 9, z });
}

// ---------- plane + game state ----------
const plane = {};
const game = { mode: 'menu', score: 0, ring: 0, time: 300, elapsed: 0, msg: '', msgT: 0, best: 0, shake: 0 };
try { game.best = Number(localStorage.getItem('kitefall-best') || 0) || 0; } catch (e) { /* private mode */ }
function resetPlane(x, y, z, heading, speed) {
  Object.assign(plane, {
    x, y, z, heading, speed, pitch: 0, bank: 0, vy: 0,
    throttle: 0.55, flaps: false, grounded: false, prop: 0,
  });
}
function newRun() {
  resetPlane(0, RUNWAY.y + 3, -800, 0, 0);
  plane.throttle = 0; plane.grounded = true;
  game.mode = 'flying'; game.score = 0; game.ring = 0; game.time = 300; game.elapsed = 0;
  say('Throttle up with W — lift off, then chase the gold ring');
  announce('New mail run. Throttle up with W, lift off, chase the gold ring.');
}
function say(text) { game.msg = text; game.msgT = 4.5; }
function announce(text) { if (statusEl) statusEl.textContent = text; }

// ---------- input: keyboard + mouse ----------
const keys = new Set();
let mouseSteer = null;
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k); initAudio();
  if (k === 'enter' && game.mode !== 'flying') newRun();
  if (k === 'r' && game.mode !== 'menu') newRun();
  if (k === 'p' && (game.mode === 'flying' || game.mode === 'paused')) game.mode = game.mode === 'flying' ? 'paused' : 'flying';
  if (k === 'c') camera.cockpit = !camera.cockpit;
  if (k === 'f') { plane.flaps = !plane.flaps; say(plane.flaps ? 'Flaps down — slower, draggier' : 'Flaps up'); }
  if (k === 'm') toggleMute();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => { initAudio(); mouseSteer = { x: e.clientX, y: e.clientY }; if (game.mode !== 'flying' && game.mode !== 'paused') newRun(); });
window.addEventListener('pointermove', (e) => { if (mouseSteer) mouseSteer = { x: e.clientX, y: e.clientY }; });
window.addEventListener('pointerup', () => { mouseSteer = null; });

// ---------- procedural audio: engine, wind, chimes ----------
let audio = null, muted = false;
function initAudio() {
  if (audio || typeof AudioContext === 'undefined') return;
  try {
    const ac = new AudioContext();
    const master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
    const eng = ac.createOscillator(); eng.type = 'sawtooth'; eng.frequency.value = 70;
    const engFilter = ac.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 420;
    const engGain = ac.createGain(); engGain.gain.value = 0.0;
    eng.connect(engFilter).connect(engGain).connect(master); eng.start();
    const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ac.createBufferSource(); wind.buffer = noiseBuf; wind.loop = true;
    const windFilter = ac.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    const windGain = ac.createGain(); windGain.gain.value = 0.0;
    wind.connect(windFilter).connect(windGain).connect(master); wind.start();
    audio = { ac, master, eng, engGain, windGain };
  } catch (e) { audio = null; }
}
function toggleMute() { muted = !muted; if (audio) audio.master.gain.value = muted ? 0 : 0.5; say(muted ? 'Sound off' : 'Sound on'); }
function chime(notes) {
  if (!audio || muted) return;
  const t0 = audio.ac.currentTime;
  notes.forEach((f, i) => {
    const o = audio.ac.createOscillator(), g = audio.ac.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + i * 0.09);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + i * 0.09 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.09 + 0.5);
    o.connect(g).connect(audio.master); o.start(t0 + i * 0.09); o.stop(t0 + i * 0.09 + 0.55);
  });
}
function thud() {
  if (!audio || muted) return;
  const t0 = audio.ac.currentTime, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(90, t0);
  o.frequency.exponentialRampToValueAtTime(34, t0 + 0.4);
  g.gain.setValueAtTime(0.5, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
  o.connect(g).connect(audio.master); o.start(t0); o.stop(t0 + 0.5);
}

// ---------- flight model ----------
const camera = { cockpit: false };
let particles = [];
function burst(x, y, z, color, n) {
  for (let i = 0; i < n; i++) particles.push({
    x, y, z, vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.3) * 22, vz: (Math.random() - 0.5) * 26,
    life: 1.1, color,
  });
}
function step(dt) {
  if (game.mode !== 'flying') return;
  game.elapsed += dt; game.time -= dt; game.msgT -= dt;
  if (game.time <= 0) { endRun(false, 'The dawn tide turned — out of time.'); return; }

  // Controls: W/S throttle, arrows pitch/roll, A/D roll, Q/E rudder,
  // held mouse steers toward the pointer, Space wheel-brake on the ground.
  if (keys.has('w') || keys.has('shift')) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (keys.has('s')) plane.throttle = clamp(plane.throttle - dt * 0.7, 0, 1);
  let pitchIn = 0, rollIn = 0;
  if (keys.has('arrowdown')) pitchIn += 1;          // pull back: nose up
  if (keys.has('arrowup')) pitchIn -= 1;
  if (keys.has('a') || keys.has('arrowleft')) rollIn -= 1;
  if (keys.has('d') || keys.has('arrowright')) rollIn += 1;
  if (mouseSteer && !plane.grounded) {
    rollIn += clamp((mouseSteer.x - W / 2) / (W * 0.32), -1, 1);
    pitchIn += clamp((H / 2 - mouseSteer.y) / (H * 0.3), -1, 1) * 0.8;
  }
  if (keys.has('q')) plane.heading -= dt * 0.22;
  if (keys.has('e')) plane.heading += dt * 0.22;

  const stallSpeed = plane.flaps ? 19 : 24;
  const authority = clamp(plane.speed / 34, 0.15, 1);
  plane.bank = clamp(plane.bank + (rollIn * 1.9 - plane.bank * (rollIn ? 0.25 : 1.5)) * dt, -1.05, 1.05);
  plane.pitch = clamp(plane.pitch + (pitchIn * 0.85 - plane.pitch * (pitchIn ? 0.2 : 1.1)) * dt * authority, -0.62, 0.62);
  if (!plane.grounded) plane.heading = angNorm(plane.heading + Math.sin(plane.bank) * dt * clamp(38 / Math.max(plane.speed, 20), 0.45, 1.15));

  const drag = 0.00042 * plane.speed * plane.speed + (plane.flaps ? 1.5 : 0) + Math.abs(plane.bank) * 0.7;
  let accel = plane.throttle * 15.5 - drag - Math.sin(plane.pitch) * 8.5;
  if (plane.grounded) accel -= plane.speed * 0.06 + (keys.has(' ') ? 9 : 0);
  plane.speed = clamp(plane.speed + accel * dt, 0, 96);
  plane.prop += dt * (4 + plane.throttle * 46);

  const groundY = Math.max(heightAt(plane.x, plane.z), 0);
  if (plane.grounded) {
    plane.vy = 0;
    plane.y = (onRunway(plane.x, plane.z) ? RUNWAY.y : groundY) + 3;
    if (plane.speed > stallSpeed + 7 && plane.pitch > 0.06) {
      plane.grounded = false; plane.vy = 4.5; plane.y += 2.5; say('Airborne! Climb to the gold ring');
      chime([523, 659]);
    }
  } else {
    const lift = clamp((plane.speed - stallSpeed) / 26, -1, 1);
    const targetVy = Math.sin(plane.pitch) * plane.speed * 0.82 + lift * 3.2 - (plane.speed < stallSpeed ? 7 : 0);
    plane.vy = lerp(plane.vy, targetVy, clamp(dt * 2.4, 0, 1));
    plane.y += plane.vy * dt;
  }
  plane.x += Math.sin(plane.heading) * plane.speed * Math.cos(plane.pitch) * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * Math.cos(plane.pitch) * dt;
  plane.x = clamp(plane.x, -2800, 2800); plane.z = clamp(plane.z, -2800, 2800);
  plane.y = Math.min(plane.y, 900);

  // Ground contact: a gentle runway arrival lands; anything else is a story.
  const floorY = (onRunway(plane.x, plane.z) ? RUNWAY.y : Math.max(heightAt(plane.x, plane.z), 0)) + 3;
  if (!plane.grounded && plane.vy <= 0.5 && plane.y <= floorY) {
    plane.y = floorY;
    const gentle = plane.vy > -9 && Math.abs(plane.bank) < 0.42;
    if (onRunway(plane.x, plane.z) && gentle && plane.speed < 52) {
      plane.grounded = true; plane.vy = 0; plane.bank *= 0.3; plane.pitch = Math.max(plane.pitch, 0);
      if (game.ring >= RINGS.length && plane.speed < 30) { finishLanding(); return; }
      say(game.ring >= RINGS.length ? 'Touchdown! Brake with Space to finish' : 'Touchdown — throttle up and take off again');
      chime([392, 523]);
    } else {
      crash(heightAt(plane.x, plane.z) <= 0 ? 'You ditched in the harbour.' : 'You met the island the hard way.');
      return;
    }
  }
  if (plane.grounded && game.ring >= RINGS.length && plane.speed < 6 && game.elapsed > 20) { finishLanding(); return; }
  if (!plane.grounded && plane.speed < stallSpeed && plane.y > floorY + 30) say('STALL — nose down, add throttle');

  // Ring course: fly through the gold ring; closeness to centre pays more.
  const ring = RINGS[game.ring];
  if (ring && !plane.grounded) {
    const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if (d < ring.r) {
      const pts = 250 + Math.round(450 * (1 - d / ring.r));
      game.score += pts; game.ring++;
      burst(ring.x, ring.y, ring.z, '#ffd166', 42);
      chime([659, 880, 1175]);
      say(game.ring >= RINGS.length ? `Final ring +${pts}! Now land on Runway 36` : `${ring.name} +${pts} — next ring lit`);
      announce(`Ring ${game.ring} of ${RINGS.length}. Score ${game.score}.`);
    }
  }
  particles = particles.filter((p) => (p.life -= dt) > 0);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 9 * dt; }
  if (audio && !muted) {
    audio.eng.frequency.value = 55 + plane.throttle * 115 + plane.speed * 0.35;
    audio.engGain.gain.value = game.mode === 'flying' ? 0.028 + plane.throttle * 0.05 : 0;
    audio.windGain.gain.value = clamp(plane.speed / 90, 0, 1) * 0.055;
  }
}
function finishLanding() {
  const bonus = Math.round(game.time) * 4;
  game.score += bonus;
  endRun(true, `Mail delivered with ${Math.round(game.time)}s to spare (+${bonus}).`);
}
function crash(why) {
  game.shake = 1; thud(); burst(plane.x, plane.y + 4, plane.z, '#ff8c66', 60);
  endRun(false, why);
}
function endRun(won, why) {
  game.mode = won ? 'won' : 'crashed';
  game.endWhy = why;
  if (game.score > game.best) {
    game.best = game.score;
    try { localStorage.setItem('kitefall-best', String(game.best)); } catch (e) { /* ignore */ }
  }
  announce(`${won ? 'Delivered' : 'Run over'}. ${why} Score ${game.score}. Press Enter to fly again.`);
  if (won) chime([523, 659, 784, 1047]);
}

// ---------- projection ----------
let cam = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0 };
function updateCamera() {
  const back = camera.cockpit ? 2 : 46, up = camera.cockpit ? 5 : 17;
  cam.x = plane.x - Math.sin(plane.heading) * back;
  cam.z = plane.z - Math.cos(plane.heading) * back;
  cam.y = plane.y + up;
  cam.heading = plane.heading;
  cam.pitch = plane.pitch * 0.55;
  cam.roll = plane.bank * 0.42;
}
function project(x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const s = Math.sin(cam.heading), c = Math.cos(cam.heading);
  const right = dx * c - dz * s;
  const fwd = dx * s + dz * c;
  if (fwd < 6) return null;
  const f = H * 1.12;
  let sx = W / 2 + (right / fwd) * f;
  let sy = H * 0.455 - ((dy / fwd) + cam.pitch * 0.55) * f;
  // Roll the whole world a little against the bank.
  const rx = sx - W / 2, ry = sy - H / 2, cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  sx = W / 2 + rx * cr - ry * sr; sy = H / 2 + rx * sr + ry * cr;
  return { x: sx, y: sy, depth: fwd, scale: f / fwd };
}
function poly(points, fill) {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

// ---------- scenery painting ----------
function groundColor(x, z, h) {
  if (h <= 0.5) {
    const wave = Math.sin(x * 0.02 + z * 0.017) > 0.55;
    return wave ? '#1b7f9e' : (Math.sin(x * 0.006 - z * 0.004) > 0 ? '#146c8c' : '#125f80');
  }
  if (h < 6) return '#e8cf9a';                       // sand rim
  const vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  if (vd < 300 && h > 120) return h > 330 ? '#6e5a63' : '#7a5c50';   // ash cone
  if (x < -350 && z > -1150 && z < 150 && h > 12) {  // rice terraces west
    const band = Math.floor(h / 7) % 3;
    return ['#7fbf4d', '#a5d65c', '#4e9e57'][band];
  }
  const checker = (Math.floor(x / 110) + Math.floor(z / 110)) % 2 === 0;
  if (h > 95) return checker ? '#5d8a52' : '#527c49';
  return checker ? '#69b455' : '#5aa84e';
}
function drawWorld(t) {
  // Dawn sky: peach horizon into deep teal, sun low in the east, a few stars.
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  sky.addColorStop(0, '#173a5e'); sky.addColorStop(0.42, '#2e6f8e');
  sky.addColorStop(0.74, '#e8906f'); sky.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sunDir = angNorm(Math.PI / 2 - cam.heading);
  if (Math.abs(sunDir) < 1.5) {
    const sx = W / 2 + Math.tan(sunDir) * H * 1.12, sy = H * 0.47;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.42);
    glow.addColorStop(0, 'rgba(255,236,190,0.95)'); glow.addColorStop(0.16, 'rgba(255,190,120,0.55)');
    glow.addColorStop(1, 'rgba(255,170,110,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(sx, sy, H * 0.045, 0, TAU); ctx.fillStyle = '#fff3cf'; ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 60; i++) {
    const a = (i * 2.399) % TAU, rel = angNorm(a - cam.heading);
    if (Math.abs(rel) > 1.2) continue;
    ctx.fillRect(W / 2 + Math.tan(rel) * H, (i * 37) % Math.round(H * 0.3), 2, 2);
  }

  // Collect painter-sorted drawables: heightfield quads + props + rings.
  const items = [];
  const CELL = 92, RANGE = 2650;
  const gx0 = Math.floor((plane.x - RANGE) / CELL), gx1 = Math.ceil((plane.x + RANGE) / CELL);
  const gz0 = Math.floor((plane.z - RANGE) / CELL), gz1 = Math.ceil((plane.z + RANGE) / CELL);
  for (let gx = gx0; gx < gx1; gx++) for (let gz = gz0; gz < gz1; gz++) {
    const x = gx * CELL, z = gz * CELL;
    const cxp = x + CELL / 2, czp = z + CELL / 2;
    const dx = cxp - plane.x, dz = czp - plane.z;
    if (dx * dx + dz * dz > RANGE * RANGE) continue;
    const corners = [[x, z], [x + CELL, z], [x + CELL, z + CELL], [x, z + CELL]];
    const pts = corners.map(([px, pz]) => project(px, Math.max(heightAt(px, pz), 0), pz));
    if (pts.some((p) => !p)) continue;
    const depth = pts.reduce((s, p) => s + p.depth, 0) / 4;
    const h = heightAt(cxp, czp);
    items.push({ depth, draw: () => poly(pts, groundColor(cxp, czp, h)) });
  }
  // Runway slab with threshold bars, centreline dashes and edge lamps.
  {
    const hw = RUNWAY.w / 2;
    const quad = [[-hw, RUNWAY.z0], [hw, RUNWAY.z0], [hw, RUNWAY.z1], [-hw, RUNWAY.z1]]
      .map(([x, z]) => project(x, RUNWAY.y, z));
    if (quad.every(Boolean)) {
      const depth = quad.reduce((s, p) => s + p.depth, 0) / 4;
      items.push({ depth: depth - 2, draw: () => {
        poly(quad, '#3c4653');
        ctx.strokeStyle = '#f4f1de'; ctx.lineWidth = Math.max(1.5, quad[0].scale * 1.4);
        for (let z = RUNWAY.z0 + 46; z < RUNWAY.z1 - 30; z += 92) {
          const a = project(0, RUNWAY.y + 0.4, z), b = project(0, RUNWAY.y + 0.4, z + 44);
          if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
        for (const zz of [RUNWAY.z0 + 14, RUNWAY.z1 - 14]) {
          for (let i = -3; i <= 3; i++) {
            const a = project(i * 6, RUNWAY.y + 0.4, zz - 9), b = project(i * 6, RUNWAY.y + 0.4, zz + 9);
            if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
          }
        }
      } });
    }
    for (const lamp of LAMPS) {
      const p = project(lamp.x, RUNWAY.y + 2, lamp.z);
      if (p) items.push({ depth: p.depth - 3, draw: () => {
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.5, 1.2, 5), 0, TAU);
        ctx.fillStyle = '#ffe9a8'; ctx.fill();
      } });
    }
  }
  for (const tree of TREES) {
    const p = project(tree.x, tree.y, tree.z);
    if (!p || p.depth > 2400) continue;
    items.push({ depth: p.depth, draw: () => {
      const s = tree.s * p.scale;
      if (s < 1.2) return;
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1, s * 0.09);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - s * 0.55); ctx.stroke();
      if (tree.palm) {
        ctx.strokeStyle = '#2e8b57'; ctx.lineWidth = Math.max(1, s * 0.11);
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.62;
          ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 0.55);
          ctx.quadraticCurveTo(p.x + Math.cos(a) * s * 0.5, p.y - s * 0.55 + Math.sin(a) * s * 0.5,
            p.x + Math.cos(a) * s * 0.72, p.y - s * 0.3 + Math.sin(a) * s * 0.42);
          ctx.stroke();
        }
      } else {
        poly([{ x: p.x - s * 0.34, y: p.y - s * 0.3 }, { x: p.x + s * 0.34, y: p.y - s * 0.3 }, { x: p.x, y: p.y - s * 1.25 }], '#256b45');
        poly([{ x: p.x - s * 0.26, y: p.y - s * 0.62 }, { x: p.x + s * 0.26, y: p.y - s * 0.62 }, { x: p.x, y: p.y - s * 1.45 }], '#2e7d4f');
      }
    } });
  }
  for (const house of HOUSES) {
    const p = project(house.x, house.y, house.z);
    if (!p || p.depth > 2400) continue;
    items.push({ depth: p.depth, draw: () => {
      const w = house.w * p.scale, h = house.h * p.scale;
      if (w < 1.5) return;
      ctx.fillStyle = house.c; ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      poly([{ x: p.x - w * 0.62, y: p.y - h }, { x: p.x + w * 0.62, y: p.y - h }, { x: p.x, y: p.y - h - w * 0.42 }], house.roof);
      ctx.fillStyle = 'rgba(255,214,120,0.95)';
      const cols = Math.max(1, Math.floor(w / 14)), rows = Math.max(1, Math.floor(h / 16));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
        if ((i * 7 + j * 3 + Math.floor(house.x)) % 3) ctx.fillRect(p.x - w / 2 + 4 + i * (w - 8) / cols, p.y - h + 5 + j * (h - 9) / rows, Math.max(1.5, w * 0.09), Math.max(1.5, h * 0.09));
    } });
  }
  for (const boat of BOATS) {
    const p = project(boat.x, 0, boat.z);
    if (!p || p.depth > 2400) continue;
    items.push({ depth: p.depth, draw: () => {
      const s = 30 * p.scale; if (s < 1.5) return;
      poly([{ x: p.x - s, y: p.y }, { x: p.x + s, y: p.y }, { x: p.x + s * 0.6, y: p.y + s * 0.28 }, { x: p.x - s * 0.6, y: p.y + s * 0.28 }], boat.c);
      poly([{ x: p.x, y: p.y }, { x: p.x, y: p.y - s * 1.15 }, { x: p.x + s * 0.62, y: p.y - s * 0.08 }], '#fff8e7');
    } });
  }
  // Lighthouse on the home island's north point, beam sweeping.
  {
    const lx = 330, lz = 430, ly = heightAt(lx, lz);
    const p = project(lx, ly, lz);
    if (p) items.push({ depth: p.depth, draw: () => {
      const s = p.scale, h = 86 * s, w = 15 * s;
      ctx.fillStyle = '#f4f1de'; ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = '#d94f3d';
      ctx.fillRect(p.x - w / 2, p.y - h * 0.78, w, h * 0.16);
      ctx.fillRect(p.x - w / 2, p.y - h * 0.42, w, h * 0.16);
      ctx.beginPath(); ctx.arc(p.x, p.y - h - 4 * s, Math.max(2, 7 * s), 0, TAU);
      ctx.fillStyle = '#ffe9a8'; ctx.fill();
    } });
  }
  for (const cloud of CLOUDS) {
    const p = project(cloud.x, cloud.y, cloud.z);
    if (!p || p.depth > 3200) continue;
    items.push({ depth: p.depth + 400, draw: () => {
      const s = cloud.s * p.scale;
      ctx.fillStyle = 'rgba(255,238,224,0.66)';
      for (const [ox, oy, r] of [[0, 0, 0.5], [-0.45, 0.08, 0.36], [0.45, 0.06, 0.4], [0.1, -0.16, 0.38]]) {
        ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * s * 0.42, 0, 0, TAU); ctx.fill();
      }
    } });
  }
  // Volcano smoke plume.
  {
    const p = project(VOLCANO.x, VOLCANO.h + 26, VOLCANO.z);
    if (p) items.push({ depth: p.depth, draw: () => {
      for (let i = 0; i < 6; i++) {
        const r = (26 + i * 17) * p.scale;
        ctx.beginPath();
        ctx.ellipse(p.x + Math.sin(t * 0.4 + i) * 8 * p.scale + i * 13 * p.scale, p.y - i * 34 * p.scale, r, r * 0.55, 0, 0, TAU);
        ctx.fillStyle = `rgba(240,230,228,${0.5 - i * 0.06})`; ctx.fill();
      }
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 8 * p.scale, 30 * p.scale, 9 * p.scale, 0, 0, TAU);
      ctx.fillStyle = '#ff7a45'; ctx.fill();
    } });
  }
  // Rings: the active one gold and pulsing with light posts, the rest teal.
  RINGS.forEach((ring, i) => {
    if (i < game.ring) return;
    const p = project(ring.x, ring.y, ring.z);
    if (!p) return;
    const active = i === game.ring;
    items.push({ depth: p.depth - 4, draw: () => {
      const r = ring.r * p.scale * (active ? 1 + Math.sin(t * 4) * 0.03 : 1);
      if (r < 3) return;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.96, 0, 0, TAU);
      ctx.strokeStyle = active ? 'rgba(255,190,60,0.35)' : 'rgba(64,224,208,0.18)';
      ctx.lineWidth = Math.max(3, r * 0.22); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.96, 0, 0, TAU);
      ctx.strokeStyle = active ? '#ffd166' : 'rgba(64,224,208,0.75)';
      ctx.lineWidth = Math.max(2, r * 0.085); ctx.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + (active ? t * 0.9 : 0);
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.96, Math.max(1.6, r * 0.055), 0, TAU);
        ctx.fillStyle = active ? '#fff3cf' : '#bff5ec'; ctx.fill();
      }
      if (active && r > 26) {
        ctx.font = `700 ${clamp(r * 0.3, 13, 30)}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.fillStyle = '#fff3cf';
        ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 6;
        ctx.fillText(String(i + 1), p.x, p.y + clamp(r * 0.11, 5, 11));
        ctx.shadowBlur = 0;
      }
    } });
  });
  for (const pt of particles) {
    const p = project(pt.x, pt.y, pt.z);
    if (p) items.push({ depth: p.depth - 6, draw: () => {
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3.2 * p.scale, 1.4, 6), 0, TAU);
      ctx.globalAlpha = clamp(pt.life, 0, 1); ctx.fillStyle = pt.color; ctx.fill(); ctx.globalAlpha = 1;
    } });
  }
  items.sort((a, b) => b.depth - a.depth);
  for (const item of items) item.draw();
}

// ---------- the aircraft: big in frame, instruments lit ----------
function drawPlane(t) {
  if (camera.cockpit) return drawCockpit(t);
  const cx = W / 2, cy = H * 0.68 + Math.sin(t * 2.1) * 3 - plane.pitch * H * 0.05;
  const s = Math.min(W, H) / 640;               // wingspan ≈ 46% of a 1280 frame
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(plane.bank * 0.85); ctx.scale(s, s);
  // Soft shadow far below is drawn in world space by the HUD pass; here the
  // airframe: cream fuselage, teal wings, coral tips, glass canopy.
  const wing = (dir) => {
    const g = ctx.createLinearGradient(0, 0, dir * 300, 0);
    g.addColorStop(0, '#12707e'); g.addColorStop(0.78, '#1899a8'); g.addColorStop(1, '#ff6b5e');
    ctx.beginPath();
    ctx.moveTo(dir * 26, -58); ctx.lineTo(dir * 296, 6); ctx.quadraticCurveTo(dir * 306, 22, dir * 288, 34);
    ctx.lineTo(dir * 30, 46); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(8,47,58,0.55)'; ctx.lineWidth = 3; ctx.stroke();
    // Aileron hinge + roundel
    ctx.beginPath(); ctx.moveTo(dir * 120, 22); ctx.lineTo(dir * 272, 30);
    ctx.strokeStyle = 'rgba(255,243,207,0.5)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(dir * 196, 8, 24, 0, TAU); ctx.fillStyle = '#ffd166'; ctx.fill();
    ctx.beginPath(); ctx.arc(dir * 196, 8, 14, 0, TAU); ctx.fillStyle = '#ff6b5e'; ctx.fill();
    ctx.beginPath(); ctx.arc(dir * 196, 8, 6, 0, TAU); ctx.fillStyle = '#fff8e7'; ctx.fill();
  };
  wing(-1); wing(1);
  // Tailplane + fin (closest to camera, bottom of frame)
  ctx.beginPath();
  ctx.moveTo(-118, 128); ctx.lineTo(118, 128); ctx.lineTo(96, 158); ctx.lineTo(-96, 158); ctx.closePath();
  ctx.fillStyle = '#12707e'; ctx.fill(); ctx.strokeStyle = 'rgba(8,47,58,0.5)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-7, 96); ctx.lineTo(0, 30); ctx.lineTo(9, 96); ctx.lineTo(13, 150); ctx.lineTo(-13, 150); ctx.closePath();
  ctx.fillStyle = '#ff6b5e'; ctx.fill();
  // Fuselage, nose away from camera
  ctx.beginPath();
  ctx.moveTo(0, -168);
  ctx.bezierCurveTo(30, -150, 38, -96, 36, -30);
  ctx.bezierCurveTo(34, 44, 26, 116, 14, 152);
  ctx.lineTo(-14, 152);
  ctx.bezierCurveTo(-26, 116, -34, 44, -36, -30);
  ctx.bezierCurveTo(-38, -96, -30, -150, 0, -168);
  ctx.closePath();
  const bodyGrad = ctx.createLinearGradient(-38, 0, 38, 0);
  bodyGrad.addColorStop(0, '#d8c49c'); bodyGrad.addColorStop(0.5, '#fff6df'); bodyGrad.addColorStop(1, '#c9b088');
  ctx.fillStyle = bodyGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,32,0.45)'; ctx.lineWidth = 3; ctx.stroke();
  // Coral cheatline
  ctx.beginPath(); ctx.moveTo(-35, -18); ctx.quadraticCurveTo(0, 2, 35, -18);
  ctx.lineTo(33, 4); ctx.quadraticCurveTo(0, 24, -33, 4); ctx.closePath();
  ctx.fillStyle = '#ff6b5e'; ctx.fill();
  // Glass canopy with lit instrument glow inside
  const glass = ctx.createLinearGradient(0, -118, 0, -18);
  glass.addColorStop(0, '#bfe9f5'); glass.addColorStop(0.55, '#2e7ea6'); glass.addColorStop(1, '#174a66');
  ctx.beginPath(); ctx.ellipse(0, -66, 25, 52, 0, 0, TAU); ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = '#0d3348'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-8, -88, 8, 26, 0.25, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
  for (const [gx, gy] of [[-11, -34], [0, -28], [11, -34]]) {
    ctx.beginPath(); ctx.arc(gx, gy, 5.5, 0, TAU); ctx.fillStyle = '#0b2536'; ctx.fill();
    ctx.beginPath(); ctx.arc(gx, gy, 3.4, 0, TAU); ctx.fillStyle = '#7ef0c9'; ctx.fill();
  }
  // Spinner + blurred prop disc at the nose
  ctx.save(); ctx.translate(0, -166);
  ctx.beginPath(); ctx.ellipse(0, 0, 74, 13, 0, 0, TAU);
  ctx.fillStyle = 'rgba(30,40,52,0.28)'; ctx.fill();
  ctx.rotate(Math.sin(plane.prop) * 0.12);
  ctx.beginPath(); ctx.ellipse(0, 0, 70, 7, 0, 0, TAU);
  ctx.fillStyle = 'rgba(30,40,52,0.4)'; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(0, -166, 13, 17, 0, 0, TAU); ctx.fillStyle = '#d94f3d'; ctx.fill();
  // Nav lights: red left, green right, white strobe on the fin
  const blink = (t % 1.1) < 0.12;
  for (const [lx, ly, c] of [[-296, 16, '#ff4757'], [296, 16, '#2ed573']]) {
    ctx.beginPath(); ctx.arc(lx, ly, blink ? 9 : 6, 0, TAU);
    ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = blink ? 22 : 9; ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.beginPath(); ctx.arc(0, 44, blink ? 7 : 4.5, 0, TAU);
  ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = blink ? 20 : 6; ctx.fill(); ctx.shadowBlur = 0;
  ctx.restore();
}
function drawCockpit(t) {
  // Nose cowl centre-frame, dashboard with three lit gauges, frame pillars.
  const cx = W / 2;
  ctx.beginPath();
  ctx.moveTo(cx - W * 0.085, H * 0.78); ctx.quadraticCurveTo(cx, H * 0.545, cx + W * 0.085, H * 0.78);
  ctx.lineTo(cx + W * 0.11, H); ctx.lineTo(cx - W * 0.11, H); ctx.closePath();
  const cowl = ctx.createLinearGradient(cx - 90, 0, cx + 90, 0);
  cowl.addColorStop(0, '#c9b088'); cowl.addColorStop(0.5, '#fff6df'); cowl.addColorStop(1, '#b89a6e');
  ctx.fillStyle = cowl; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, H * 0.625, W * 0.055, 11, 0, 0, TAU);
  ctx.fillStyle = 'rgba(30,40,52,0.5)'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, H * 0.625, 9, 0, TAU); ctx.fillStyle = '#d94f3d'; ctx.fill();
  // Dashboard
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.84);
  ctx.quadraticCurveTo(W * 0.5, H * 0.74, W, H * 0.84);
  ctx.lineTo(W, H); ctx.closePath();
  ctx.fillStyle = '#16222e'; ctx.fill();
  ctx.strokeStyle = '#2e4a5e'; ctx.lineWidth = 3; ctx.stroke();
  const gauge = (gx, label, frac, color) => {
    const gy = H * 0.915, r = Math.min(W, H) * 0.062;
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.fillStyle = '#0b1620'; ctx.fill();
    ctx.strokeStyle = '#7ef0c9'; ctx.lineWidth = 2.5; ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.8, gy + Math.sin(a) * r * 0.8);
      ctx.lineTo(gx + Math.cos(a) * r * 0.94, gy + Math.sin(a) * r * 0.94);
      ctx.strokeStyle = '#cfe8ef'; ctx.lineWidth = 2; ctx.stroke();
    }
    const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * r * 0.78, gy + Math.sin(na) * r * 0.78);
    ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(gx, gy, 5, 0, TAU); ctx.fillStyle = '#ffd166'; ctx.fill();
    ctx.font = `700 ${Math.max(12, r * 0.34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillStyle = '#7ef0c9'; ctx.fillText(label, gx, gy + r * 0.62);
  };
  gauge(W * 0.3, 'ALT', plane.y / 700, '#ffd166');
  gauge(W * 0.5, 'SPD', plane.speed / 96, '#ff8c66');
  gauge(W * 0.7, 'HDG', ((plane.heading * 180 / Math.PI) + 360) % 360 / 360, '#7ef0c9');
  // Pillars + glareshield lamps
  ctx.fillStyle = 'rgba(18,30,42,0.92)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.055, 0); ctx.lineTo(W * 0.11, H * 0.84); ctx.lineTo(0, H * 0.9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.945, 0); ctx.lineTo(W * 0.89, H * 0.84); ctx.lineTo(W, H * 0.9); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(W * (0.42 + i * 0.04), H * 0.815, 4.5, 0, TAU);
    ctx.fillStyle = i < 3 ? '#7ef0c9' : '#ffd166'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
  }
}

// ---------- HUD ----------
function panel(x, y, w, h) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = 'rgba(8,26,38,0.66)'; ctx.fill();
  ctx.strokeStyle = 'rgba(126,240,201,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
}
function drawHUD(t) {
  const altFt = Math.max(0, Math.round(plane.y * 3.281));
  const spdKt = Math.round(plane.speed * 1.944);
  const hdg = Math.round(((plane.heading * 180 / Math.PI) + 360) % 360);
  ctx.textBaseline = 'alphabetic';
  // Objective + score, top-left
  panel(16, 14, 330, 92);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText('KITEFALL HARBOR', 32, 46);
  ctx.fillStyle = '#eaf6f8'; ctx.font = '600 19px system-ui, sans-serif';
  const objective = game.ring < RINGS.length
    ? `Ring ${game.ring + 1}/${RINGS.length} · ${RINGS[game.ring].name}`
    : 'Land on Runway 36';
  ctx.fillText(objective, 32, 74);
  ctx.fillStyle = '#7ef0c9'; ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`SCORE ${game.score}   TIME ${Math.max(0, Math.ceil(game.time))}s`, 32, 98);
  // Compass tape, top-centre
  const cw = 340, cx0 = W / 2 - cw / 2;
  panel(cx0, 14, cw, 56);
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx0 + 4, 18, cw - 8, 48, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 10) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 2.6;
    ctx.fillStyle = deg % 90 === 0 ? '#ffd166' : '#cfe8ef';
    ctx.font = deg % 90 === 0 ? '800 21px system-ui, sans-serif' : '600 16px system-ui, sans-serif';
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(Math.round(deg / 10)).padStart(2, '0');
    ctx.fillText(label, x, 48);
    ctx.fillRect(x - 1, 54, 2, 8);
  }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(W / 2 - 9, 14); ctx.lineTo(W / 2 + 9, 14); ctx.lineTo(W / 2, 27); ctx.closePath();
  ctx.fillStyle = '#ff6b5e'; ctx.fill();
  ctx.font = '800 20px system-ui, sans-serif'; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, W / 2, 92);
  // Altitude, bottom-left — big enough to read at a glance
  panel(16, H - 118, 252, 102);
  ctx.textAlign = 'left'; ctx.fillStyle = '#7ef0c9'; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('ALTITUDE', 32, H - 88);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 46px system-ui, sans-serif';
  ctx.fillText(`${altFt}`, 32, H - 42);
  const altW = ctx.measureText(`${altFt}`).width;
  ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = '#ffd166';
  ctx.fillText('ft', 40 + altW, H - 42);
  ctx.font = '600 16px system-ui, sans-serif'; ctx.fillStyle = plane.vy < -6 ? '#ff8c66' : '#cfe8ef';
  ctx.fillText(`${plane.vy >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(plane.vy * 197))} fpm`, 150, H - 88);
  // Speed + throttle, bottom-right
  panel(W - 268, H - 118, 252, 102);
  ctx.fillStyle = '#7ef0c9'; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('AIRSPEED', W - 252, H - 88);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 46px system-ui, sans-serif';
  ctx.fillText(`${spdKt}`, W - 252, H - 42);
  const spdW = ctx.measureText(`${spdKt}`).width;
  ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = '#ffd166';
  ctx.fillText('kt', W - 244 + spdW, H - 42);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(W - 252, H - 32, 220, 10);
  ctx.fillStyle = '#ff8c66'; ctx.fillRect(W - 252, H - 32, 220 * plane.throttle, 10);
  ctx.font = '600 15px system-ui, sans-serif'; ctx.fillStyle = '#cfe8ef';
  ctx.textAlign = 'right';
  ctx.fillText(`THR ${Math.round(plane.throttle * 100)}%${plane.flaps ? ' · FLAPS' : ''}`, W - 32, H - 88);
  ctx.textAlign = 'left';
  // Minimap, top-right
  const mx = W - 92, my = 92, mr = 74;
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU);
  ctx.fillStyle = 'rgba(10,52,74,0.72)'; ctx.fill();
  ctx.strokeStyle = 'rgba(126,240,201,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  const mapPt = (x, z) => [mx + (x / 2400) * mr, my - (z / 2400) * mr];
  ctx.fillStyle = '#69b455';
  for (const isl of ISLANDS) {
    const [ix, iy] = mapPt(isl.x, isl.z);
    ctx.beginPath(); ctx.ellipse(ix, iy, isl.rx / 2400 * mr, isl.rz / 2400 * mr, 0, 0, TAU); ctx.fill();
  }
  RINGS.forEach((ring, i) => {
    if (i < game.ring) return;
    const [rx, ry] = mapPt(ring.x, ring.z);
    ctx.beginPath(); ctx.arc(rx, ry, i === game.ring ? 6 : 3.5, 0, TAU);
    ctx.fillStyle = i === game.ring ? '#ffd166' : '#40e0d0'; ctx.fill();
  });
  const [px, py] = mapPt(plane.x, plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.heading);
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
  ctx.font = '800 15px system-ui, sans-serif'; ctx.fillStyle = '#ffd166'; ctx.textAlign = 'center';
  ctx.fillText('N', mx, my - mr + 17);
  // Next-ring guide arrow + distance
  const target = game.ring < RINGS.length ? RINGS[game.ring] : { x: 0, y: RUNWAY.y, z: -420, name: 'Runway 36' };
  const bearing = Math.atan2(target.x - plane.x, target.z - plane.z);
  const rel = angNorm(bearing - plane.heading);
  const dist = Math.round(Math.hypot(target.x - plane.x, target.z - plane.z));
  ctx.save(); ctx.translate(W / 2, 132); ctx.rotate(rel);
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(11, 10); ctx.lineTo(0, 3); ctx.lineTo(-11, 10); ctx.closePath();
  ctx.fillStyle = '#ffd166'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 5; ctx.fill(); ctx.restore();
  ctx.font = '700 17px system-ui, sans-serif'; ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 5;
  ctx.fillText(`${target.name} · ${dist} m`, W / 2, 168);
  ctx.shadowBlur = 0;
  // Centre message + controls hint
  if (game.msgT > 0 && game.msg) {
    ctx.font = '800 27px system-ui, sans-serif';
    const w = ctx.measureText(game.msg).width + 44;
    panel(W / 2 - w / 2, H - 176, w, 48);
    ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'center';
    ctx.fillText(game.msg, W / 2, H - 143);
  }
  ctx.font = '600 15.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(234,246,248,0.92)';
  ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 4;
  ctx.fillText('W/S throttle · ←→/A D bank · ↓ pull up · ↑ push down · hold mouse to steer · F flaps · C cockpit · P pause · R restart', W / 2, H - 8);
  ctx.shadowBlur = 0;
  if (!plane.grounded && plane.speed < (plane.flaps ? 19 : 24) && game.mode === 'flying') {
    ctx.font = '900 34px system-ui, sans-serif'; ctx.fillStyle = (t % 0.7) < 0.42 ? '#ff4757' : '#ffd166';
    ctx.fillText('⚠ STALL', W / 2, H * 0.3);
  }
}
function drawOverlay() {
  if (game.mode === 'flying') return;
  ctx.fillStyle = 'rgba(6,20,32,0.44)'; ctx.fillRect(0, 0, W, H);
  const bw = Math.min(720, W * 0.86), bh = game.mode === 'menu' ? 392 : 300;
  const bx = W / 2 - bw / 2, by = H / 2 - bh / 2;
  panel(bx, by, bw, bh);
  ctx.textAlign = 'center';
  if (game.mode === 'menu') {
    ctx.fillStyle = '#ffd166'; ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText('KITEFALL HARBOR', W / 2, by + 76);
    ctx.fillStyle = '#eaf6f8'; ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText('Dawn mail-run over a volcanic archipelago.', W / 2, by + 116);
    ctx.fillText('Take off, thread 8 gold rings, land back on Runway 36.', W / 2, by + 148);
    ctx.font = '600 18.5px system-ui, sans-serif'; ctx.fillStyle = '#cfe8ef';
    const lines = [
      'W / S — throttle        A D or ← → — bank        ↓ pull up · ↑ push down',
      'Hold mouse — steer toward pointer        F — flaps        Space — wheel brake',
      'C — cockpit camera        P — pause        M — sound        R — restart',
      'Centre of each ring pays most. Gentle + slow on the runway to land.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, by + 196 + i * 34));
    ctx.fillStyle = '#7ef0c9'; ctx.font = '800 25px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to fly', W / 2, by + bh - 34);
    if (game.best) { ctx.fillStyle = '#ffd166'; ctx.font = '700 18px system-ui, sans-serif'; ctx.fillText(`Best score ${game.best}`, W / 2, by + bh - 66); }
  } else if (game.mode === 'paused') {
    ctx.fillStyle = '#ffd166'; ctx.font = '900 46px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, by + 110);
    ctx.fillStyle = '#eaf6f8'; ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText('Press P to keep flying · R to restart the run', W / 2, by + 168);
  } else {
    const won = game.mode === 'won';
    ctx.fillStyle = won ? '#7ef0c9' : '#ff8c66'; ctx.font = '900 48px system-ui, sans-serif';
    ctx.fillText(won ? 'MAIL DELIVERED!' : 'RUN OVER', W / 2, by + 86);
    ctx.fillStyle = '#eaf6f8'; ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText(game.endWhy || '', W / 2, by + 132);
    ctx.font = '800 30px system-ui, sans-serif'; ctx.fillStyle = '#ffd166';
    ctx.fillText(`Score ${game.score} · Rings ${game.ring}/${RINGS.length} · Best ${game.best}`, W / 2, by + 188);
    ctx.fillStyle = '#7ef0c9'; ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to fly again', W / 2, by + bh - 42);
  }
}

// ---------- screenshot scenes (?shot=cover|bank|town|cockpit) ----------
function aimAt(ring, dist, yOff) {
  const back = dist;
  const px = ring.x, pz = ring.z - back;
  resetPlane(px, ring.y + (yOff || 0), pz, 0, 58);
  plane.throttle = 0.78; plane.pitch = 0.05;
}
function setupShot(name) {
  game.mode = 'flying'; game.msg = ''; game.msgT = 0;
  if (name === 'cover') {
    // Northbound over the home island, gold Ring 1 dead ahead, sea beyond.
    aimAt(RINGS[0], 285, 16);
    game.score = 0; game.ring = 0; game.time = 292;
    say('Ring 1 · North Gate — thread the gold ring');
  } else if (name === 'bank') {
    // Banking over the western rice terraces toward Ring 7.
    resetPlane(-820, RINGS[6].y + 12, RINGS[6].z - 325, 0.1, 62);
    plane.bank = 0.5; plane.throttle = 0.82; plane.pitch = 0.04;
    game.score = 2850; game.ring = 6; game.time = 148;
    say('Terrace Steps — bank through the ring');
  } else if (name === 'town') {
    // Southbound over Lantern Town's lit rooftops, volcano astern-left.
    resetPlane(1430, RINGS[3].y + 30, RINGS[3].z + 242, Math.atan2(RINGS[3].x - 1430, -242), 60);
    plane.bank = -0.22; plane.throttle = 0.74; plane.pitch = -0.02;
    game.score = 1720; game.ring = 3; game.time = 205;
    say('Lantern Town — mind the rooftops');
  } else if (name === 'cockpit') {
    // Final approach: cockpit gauges lit, Runway 36 ahead, lamps in a row.
    camera.cockpit = true;
    resetPlane(0, 64, -1035, 0, 39);
    plane.throttle = 0.34; plane.flaps = true; plane.pitch = -0.04; plane.vy = -3.4;
    game.score = 4300; game.ring = RINGS.length; game.time = 96;
    say('Final approach — Runway 36, flaps down');
  }
  updateCamera();
}
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) setupShot(shotName);
else { resetPlane(0, RUNWAY.y + 3, -800, 0, 0); plane.throttle = 0; plane.grounded = true; updateCamera(); }

// ---------- main loop ----------
let last = performance.now(), clock = 0;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  if (!shotName) { step(dt); clock += dt; }
  else clock = 2.35;                       // frozen, photogenic instant
  updateCamera();
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 14 * game.shake, (Math.random() - 0.5) * 14 * game.shake);
    game.shake = Math.max(0, game.shake - dt * 1.6);
  }
  drawWorld(clock);
  drawPlane(clock);
  ctx.restore();
  drawHUD(clock);
  drawOverlay();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

'use strict';
/* ASCII — Living Typography
   Sections: math · renderer · input · audio · scenes · particles · loop */

// ---------- math ----------
const { sin, cos, abs, min, max, floor, hypot, exp, random, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const hash = n => { const s = sin(n * 127.1) * 43758.5453; return s - floor(s); };
function noise(x, y = 0) {                      // smooth 2D value noise, 0..1
  const ix = floor(x), iy = floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const n = ix + iy * 57;
  const a = hash(n), b = hash(n + 1), c = hash(n + 57), d = hash(n + 58);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

// ---------- renderer (cached glyph sprites) ----------
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d', { alpha: false });
const COLORS = ['#3f4243', '#7d8082', '#e8e8e4', '#5dff9b']; // dim, grey, white, green
const RAMP = ' ..`:-~=+*ox#%@';
const NOISE_CHARS = '01<>/\\|{}[]#$%&*+=?';
const sprites = new Map();
let W, H, dpr, CW, CH, cols, rows, values, seeds;

function glyph(ch, tone, x, y) {
  const key = ch + tone;
  let s = sprites.get(key);
  if (!s) {
    s = document.createElement('canvas');
    s.width = Math.ceil(CW * dpr); s.height = Math.ceil(CH * dpr);
    const g = s.getContext('2d');
    g.scale(dpr, dpr);
    g.font = `${CH - 2}px "IBM Plex Mono", Menlo, Consolas, monospace`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = COLORS[tone];
    g.fillText(ch, CW / 2, CH / 2);
    sprites.set(key, s);
  }
  ctx.drawImage(s, x, y, CW, CH);
}

function resize() {
  W = innerWidth; H = innerHeight; dpr = min(devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  CW = W < 600 ? 8 : W > 1800 ? 11 : 9;
  CH = Math.round(CW * 1.65);
  cols = Math.ceil(W / CW); rows = Math.ceil(H / CH);
  values = new Float32Array(cols * rows);
  seeds = Float32Array.from({ length: cols * rows }, (_, i) => hash(i + 1));
  sprites.clear();
  buildParticles();
  buildWord();
}

// ---------- input ----------
const pointer = { x: -999, y: -999, vx: 0, vy: 0, force: 0 };
const ripples = [];
function move(e) {
  if (pointer.x > -999) { pointer.vx = e.clientX - pointer.x; pointer.vy = e.clientY - pointer.y; }
  pointer.x = e.clientX; pointer.y = e.clientY;
  pointer.force = min(1, pointer.force + .2);
  audio.steer(pointer.x / W, pointer.y / H);
}
canvas.addEventListener('pointermove', move);
canvas.addEventListener('pointerdown', e => {
  pointer.x = -999; move(e);
  ripples.push({ x: e.clientX, y: e.clientY, t: clock });
  if (ripples.length > 5) ripples.shift();
  for (const p of particles) {
    const dx = p.x - e.clientX, dy = p.y - e.clientY, d = hypot(dx, dy) || 1;
    if (d < 180) { p.vx += dx / d * (180 - d) * .08; p.vy += dy / d * (180 - d) * .08; }
  }
  audio.pluck(1 - e.clientY / H);
});

// ---------- audio (generated, optional mic) ----------
const audio = {
  ctx: null, on: false, mic: null, data: null,
  init() {
    if (this.ctx) return this.ctx.resume();
    const a = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.an = a.createAnalyser(); this.an.fftSize = 512; this.an.smoothingTimeConstant = .8;
    this.data = new Uint8Array(this.an.frequencyBinCount);
    this.out = a.createGain(); this.out.gain.value = 0;
    this.filter = a.createBiquadFilter(); this.filter.frequency.value = 600; this.filter.Q.value = 6;
    this.filter.connect(this.out);
    this.out.connect(this.an); this.out.connect(a.destination);
    for (const f of [55, 82.5, 110.4, 165]) {
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = .12;
      o.connect(g); g.connect(this.filter); o.start();
    }
  },
  toggle() {
    this.init(); this.on = !this.on;
    this.out.gain.setTargetAtTime(this.on ? .25 : 0, this.ctx.currentTime, .3);
    setButton('sound', this.on, 's sound');
  },
  steer(x, y) {
    if (this.on) this.filter.frequency.setTargetAtTime(150 + x * 1800 + (1 - y) * 600, this.ctx.currentTime, .1);
  },
  pluck(pitch) {
    if (!this.on) return;
    const a = this.ctx, t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'triangle'; o.frequency.value = 220 * 2 ** (floor(pitch * 10) / 5);
    g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.2);
    o.connect(g); g.connect(this.an); g.connect(a.destination); o.start(t); o.stop(t + 1.3);
  },
  async toggleMic() {
    if (this.mic) {
      this.mic.stream.getTracks().forEach(t => t.stop());
      this.mic.disconnect(); this.mic = null;
      return setButton('mic', false, 'm mic');
    }
    try {
      this.init();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mic = this.ctx.createMediaStreamSource(stream);
      this.mic.connect(this.an);            // analysed only, never played back
      setButton('mic', true, 'm mic');
      setMode(2);
    } catch {
      hint.textContent = 'Microphone unavailable. Allow access in your browser, or serve the folder from localhost.';
    }
  },
  read() { if (this.on || this.mic) this.an.getByteFrequencyData(this.data); },
  level(u) {                                 // spectrum value at 0..1
    if (!this.on && !this.mic) return 0;
    return this.data[floor(u ** 1.6 * (this.data.length * .6))] / 255;
  }
};
function setButton(id, on, label) {
  const b = document.getElementById(id);
  b.setAttribute('aria-pressed', on);
  b.textContent = `${label} ${on ? 'on' : 'off'}`;
}

// ---------- scenes: each writes {v: density, tone, ch} for a pixel ----------
const cell = { v: 0, tone: 1, ch: '' };
const put = (v, tone, ch = '') => { cell.v = v; cell.tone = tone; cell.ch = ch; };

const LAYERS = [ // base height, amplitude, frequency, drift
  [.66, .42, 3.1, .008], [.73, .3, 4.7, .018], [.8, .2, 6.3, .035]
];
function ridge(i, u, t) {
  const [base, amp, f, drift] = LAYERS[i];
  const x = u * f * clamp(W / H, .7, 2) + t * drift * 3 + i * 17 + (pointer.x > 0 ? (pointer.x / W - .5) * i * .15 : 0);
  return base - amp * (noise(x) * .75 + noise(x * 3.3) * .2 + noise(x * 11) * .05);
}

function land(x, y, t) {
  const u = x / W, v = y / H;
  for (let i = 2; i >= 0; i--) {
    const r = ridge(i, u, t);
    if (i === 2) {                                     // pines on the front ridge
      const k = floor(x / (CW * 3)), dx = abs(x - (k + .5) * CW * 3);
      const height = hash(k) < .35 ? .03 + hash(k + 9) * .05 : 0;
      if (v < r && v > r - height && dx < (v - r + height) / height * CW * 1.4)
        return put(.7, 3, dx < CW * .5 ? '|' : x < (k + .5) * CW * 3 ? '/' : '\\');
    }
    if (v > r) {
      const d = v - r;
      if (d < CH / H) {
        const slope = ridge(i, u + CW / W, t) - r;
        return put(.6 + i * .15, i ? 2 : 1, abs(slope) < .003 ? '_' : slope < 0 ? '/' : '\\');
      }
      return put(clamp(.14 + i * .07 + noise(x * .03 + i * 9, y * .05) * .3 - d * .9), i === 2 ? 1 : 0);
    }
  }
  const R = min(W, H) * .09, d = hypot(x - W * .76, y - H * .24);
  if (d < R) return put(.95 - noise(x * .05, y * .05) * .55, 2);
  if (d < R * 2) return put((1 - (d - R) / R) * .22, 1);
  const wave = noise(u * 3 + t * .08, t * .05);
  const band = exp(-((v - .14 - wave * .25) ** 2) * 300) * noise(u * 18 - t * .2, v * 4);
  if (band > .15) return put(band * .55, 3, band < .35 ? ':' : '|');
  const s = hash(floor(x / CW) * 13.7 + floor(y / CH) * 91.3);
  if (s < .014) return put(.5, sin(t * 2 + s * 900) > .7 ? 2 : 0, sin(t * 2 + s * 900) > .7 ? '*' : '.');
  put(0, 0);
}

const scenes = [
  { name: 'terrain', hint: 'Move to bend the landscape. Click to drop a ripple.',
    at(x, y, t) {
      const water = H * .76;
      if (y < water) return land(x, y, t);
      const depth = (y - water) / H;
      land(x + sin(y * .12 - t * 2) * (3 + depth * 60), water - (y - water) * 1.7, t);
      const shimmer = sin(y * .35 - t * 3 + noise(x * .02, y * .08 - t * .4) * 7);
      if (shimmer > .55) put(.3 + cell.v * .4, cell.tone === 3 ? 3 : 1, '~');
      else put(cell.v * .45, cell.tone === 3 ? 3 : 0);
    } },
  { name: 'flow', hint: 'Move to stir the current. Click to disturb it.',
    at(x, y, t) {
      const q = noise(x * .004 + t * .12, y * .004);
      const f = noise(x * .005 + q * 3, y * .005 - t * .1 + q * 2);
      const v = abs(sin(f * 18 + t * .7)) ** 4;
      put(v, f > .66 ? 3 : v > .7 ? 2 : v > .25 ? 1 : 0);
    } },
  { name: 'signal', hint: 'Press s for sound or m for mic. Your cursor raises the spectrum.',
    at(x, y, t) {
      const u = abs(x / W - .5) * 2, mid = H * .48;
      const idle = noise(u * 9 - t * 1.4, t * .6) ** 2 * (1 - u * .6) * .6;
      const near = exp(-(((x - pointer.x) / 90) ** 2)) * pointer.force * (1 - clamp(pointer.y / H)) * .8;
      const level = clamp(max(audio.level(u), idle) + near);
      const h = level * H * .34, d = abs(y - mid);
      const scope = mid + sin(x * .025 + t * 5) * sin(x * .007 - t * 2) * H * (.02 + level * .1);
      if (abs(y - scope) < CH * .6) return put(1, 3, '=');
      if (floor(x / CW) % 3 === 2) return put(0, 0);
      if (d < h) return put(.25 + d / h * .65, d > h - CH * 1.5 ? 3 : d > h * .5 ? 2 : 1);
      put(d < h + CH * 3 ? .12 : 0, 0);
    } },
  { name: 'type', hint: 'Type a word below. Sweep through it and watch it rebuild.',
    at(x, y, t) {
      const n = noise(x * .006, y * .006 + t * .08);
      put(n > .55 ? (n - .55) * .7 : 0, 0, '·');
    } }
];

// ---------- particles ----------
let particles = [], targets = [];
function buildParticles() {
  const n = W < 600 ? 450 : 900;
  particles = Array.from({ length: n }, (_, i) => ({
    x: random() * W, y: random() * H, vx: 0, vy: 0, i,
    ch: 'ASCII01*+·:'[i % 11]
  }));
}
function buildWord() {
  const text = wordInput.value.trim() || 'ASCII';
  const off = document.createElement('canvas');
  off.width = W; off.height = H;
  const g = off.getContext('2d', { willReadFrequently: true });
  let size = min(H * .4, 320);
  g.font = `900 ${size}px monospace`;
  size *= min(1, W * .86 / g.measureText(text).width);
  g.font = `900 ${size}px monospace`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  g.fillText(text, W / 2, H * .47);
  const data = g.getImageData(0, 0, W, H).data;
  let step = 5, pts;
  do {                                  // coarsen until particles can cover the word
    pts = [];
    for (let y = 0; y < H; y += step)
      for (let x = 0; x < W; x += step)
        if (data[(y * W + x) * 4 + 3] > 128) pts.push({ x, y });
    step++;
  } while (pts.length > particles.length);
  targets = pts;
}

function updateParticles(t, dt) {
  const limit = mode === 3 ? particles.length : particles.length * .3;
  for (let i = 0; i < limit; i++) {
    const p = particles[i];
    let tone = 1;
    const home = mode === 3 && targets[i];
    if (home) {
      p.vx += (home.x - p.x) * .012 * dt; p.vy += (home.y - p.y) * .012 * dt;
      tone = hypot(home.x - p.x, home.y - p.y) > 12 ? 3 : 2;
    } else if (mode === 0) {                              // fireflies
      p.vx += (noise(i, t * .4) - .5) * .12 * dt;
      p.vy += (noise(i + 50, t * .4) - .5) * .12 * dt;
      tone = sin(t * 2 + i) > .6 ? 3 : 0;
    } else if (mode === 2) {                              // rising sparks
      p.vy -= (.01 + audio.level(p.x / W) * .2) * dt;
      p.vx += (noise(i, t) - .5) * .1 * dt;
      tone = i % 4 ? 0 : 3;
    } else {                                              // flow field
      const a = noise(p.x * .004, p.y * .004 + t * .1) * PI * 4;
      p.vx += cos(a) * .12 * dt; p.vy += sin(a) * .12 * dt;
      tone = i % 7 ? (mode === 3 ? 0 : 2) : 3;
    }
    const dx = p.x - pointer.x, dy = p.y - pointer.y, d = hypot(dx, dy) || 1;
    if (d < 110) {
      const f = (1 - d / 110) * 1.6 * dt;
      p.vx += dx / d * f; p.vy += dy / d * f;
    }
    const drag = (home ? .86 : .94) ** dt;
    p.vx *= drag; p.vy *= drag;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (!home) { p.x = (p.x + W) % W; p.y = (p.y + H) % H; }
    const speed = abs(p.vx) + abs(p.vy);
    glyph(speed > 3 ? (abs(p.vx) > abs(p.vy) ? '-' : '|') : p.ch, tone, p.x - CW / 2, p.y - CH / 2);
  }
}

// ---------- modes & UI ----------
const hint = document.getElementById('hint');
const status = document.getElementById('status');
const wordInput = document.getElementById('word');
const buttons = [...document.querySelectorAll('[data-mode]')];
let mode = 0, previous = 0, switched = -9, clock = 0;

function setMode(next) {
  next = (next + scenes.length) % scenes.length;
  if (next !== mode) { previous = mode; mode = next; switched = clock; }
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === mode));
  hint.textContent = scenes[mode].hint;
  wordInput.hidden = mode !== 3;
}
buttons.forEach(b => b.onclick = () => setMode(+b.dataset.mode));
document.getElementById('sound').onclick = () => audio.toggle();
document.getElementById('mic').onclick = () => audio.toggleMic();
wordInput.oninput = buildWord;
addEventListener('keydown', e => {
  if (e.target === wordInput) { if (e.key === 'Escape' || e.key === 'Enter') wordInput.blur(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key >= '1' && e.key <= '4') setMode(e.key - 1);
  else if (e.key === 'ArrowRight') setMode(mode + 1);
  else if (e.key === 'ArrowLeft') setMode(mode - 1);
  else if (e.key.toLowerCase() === 's') audio.toggle();
  else if (e.key.toLowerCase() === 'm') audio.toggleMic();
});

// ---------- loop ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .3 : 1;
let last = performance.now(), fps = 60, frames = 0;

function frame(now) {
  const ms = min(now - last, 50); last = now;
  const dt = ms / 16.67;
  clock += ms / 1000;
  const t = clock * calm;
  fps += (1000 / max(ms, 1) - fps) * .05;
  audio.read();
  pointer.force *= .975 ** dt;
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, W, H);

  const ease = 1 - .8 ** dt;
  const sweep = (clock - switched) / 1.1;
  while (ripples.length && clock - ripples[0].t > 2) ripples.shift();

  for (let r = 0, i = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, i++) {
      const x = c * CW, y = r * CH;
      let sx = x, sy = y, glow = 0;

      // pointer lens: swirl and push the sample point
      const dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy;
      if (d2 < 32400 && pointer.force > .02) {
        const k = (1 - d2 / 32400) ** 2 * pointer.force;
        sx -= (dx - dy) * k * .7 + pointer.vx * k * 2;
        sy -= (dy + dx) * k * .7 + pointer.vy * k * 2;
        glow = k;
      }
      for (const rp of ripples) {
        const age = clock - rp.t, ex = x - rp.x, ey = y - rp.y, d = hypot(ex, ey) || 1;
        const band = d - age * 420;
        if (abs(band) < 50) {
          const k = cos(band / 50 * PI / 2) * (1 - age / 2);
          sx -= ex / d * k * 30; sy -= ey / d * k * 30; glow = max(glow, k * .7);
        }
      }

      // left-to-right dissolve between modes
      const edge = sweep * 1.3 - c / cols - seeds[i] * .25;
      scenes[edge < 0 ? previous : mode].at(sx, sy, t);

      values[i] += (cell.v - values[i]) * ease;
      let v = values[i], tone = cell.tone, ch = cell.ch;
      if (!ch || abs(cell.v - v) > .15) ch = RAMP[floor(clamp(v) * (RAMP.length - 1))];
      if ((edge >= 0 && edge < .08) || glow > .35 && seeds[i] < glow * .45) {
        ch = NOISE_CHARS[floor((seeds[i] * 97 + t * 14) % NOISE_CHARS.length)];
        tone = 3; v = 1;
      }
      if (v > .05 && ch !== ' ') glyph(ch, tone, x, y);
    }
  }
  updateParticles(t, dt);
  pointer.vx *= .85; pointer.vy *= .85;

  if (frames++ % 12 === 0) {
    const px = pointer.x < 0 ? '---' : String(floor(pointer.x / CW)).padStart(3, '0');
    const py = pointer.y < 0 ? '---' : String(floor(pointer.y / CH)).padStart(3, '0');
    status.textContent = `${scenes[mode].name}\n${cols}×${rows}  ${fps.toFixed(0)} fps\ncol ${px} row ${py}`;
  }
  requestAnimationFrame(frame);
}

let resizeTimer;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); });
resize();
setMode(0);
requestAnimationFrame(frame);

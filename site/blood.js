// The title, out of voxels: BLOODY is blood, VOXEL ENGINE is bone, and the first runs down over the second and all that is below it.
// Without this script it is written in letters.
const GLYPHS = {
  B: "11110 10001 10001 11110 10001 10001 11110", D: "11110 10001 10001 10001 10001 10001 11110", E: "11111 10000 10000 11110 10000 10000 11111",
  G: "01110 10001 10000 10111 10001 10001 01110", I: "01110 00100 00100 00100 00100 00100 01110", L: "10000 10000 10000 10000 10000 10000 11111",
  N: "10001 11001 10101 10101 10011 10001 10001", O: "01110 10001 10001 10001 10001 10001 01110", V: "10001 10001 10001 10001 10001 01010 00100",
  X: "10001 10001 01010 00100 01010 10001 10001", Y: "10001 10001 10001 01010 00100 00100 00100", " ": "",
};
/** The size of the title in voxels, how deep its letters are, and how far the blood runs on below the header, in pixels. */
const WIDE = 156, DEPTH = 2, BELOW = 56;
const BLOOD = 1, BONE = 2, STEP = 1000 / 30;

const hero = document.querySelector(".hero"), title = hero.querySelector("h1");
const canvas = document.createElement("canvas"), paper = canvas.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const dice = (from, to) => from + Math.random() * (to - from);
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

/** Everything is counted in voxels. `wet` is how thick the blood is on the glass, and `pool` how high it stands at the bottom. */
let cell, w, h, floor, left, top0, image, solid, wet, pool, swell, deep, edges, runs, drops, clock = 0;

function lay() {
  const box = hero.getBoundingClientRect(), at = title.getBoundingClientRect(), sharp = devicePixelRatio || 1;
  cell = Math.max(1, Math.floor(at.width * sharp / (WIDE + DEPTH))) / sharp;
  w = Math.ceil(box.width / cell); h = Math.ceil((box.height + BELOW) / cell); floor = Math.floor(box.height / cell);
  left = Math.round((at.left - box.left) / cell); top0 = Math.round((at.top - box.top) / cell) + DEPTH;
  canvas.width = w; canvas.height = h;
  canvas.style.width = `${w * cell}px`; canvas.style.height = `${h * cell}px`;
  image = paper.createImageData(w, h);
  solid = new Uint8Array(w * h); wet = new Float32Array(w * h);
  pool = new Float32Array(w).fill(deep = Math.round(40 / cell)); swell = new Float32Array(w);
  runs = []; drops = [];
  write("BLOODY", BLOOD, 26, 4, 5, 0, 1);
  write("VOXEL ENGINE", BONE, 13, 2, 2, 41, 0);
  // It drips from the feet of the letters, so that they stay open.
  edges = [];
  for (let i = w * (top0 + 34); i < w * (top0 + 35); i++) if (solid[i] === BLOOD) edges.push(i);
}
/** `apart` is from letter to letter, `sx` and `sy` how large a dot of a letter is, and `fat` how much wider it is made. */
function write(text, what, apart, sx, sy, down, fat) {
  [...text].forEach((letter, n) => GLYPHS[letter].split(" ").forEach((row, j) => [...row].forEach((dot, i) => {
    if (dot !== "1") return;
    for (let y = 0; y < sy; y++) for (let x = -fat; x < sx + fat; x++) solid[(top0 + down + j * sy + y) * w + left + 1 + n * apart + i * sx + x] = what;
  })));
}

const wets = (x, y, much, isBefore = true) => { x |= 0; y |= 0; if (x >= 0 && x < w && y >= 0 && y < h && (isBefore || solid[y * w + x] !== BONE)) wet[y * w + x] = Math.max(wet[y * w + x], much); };
/** Most of it runs down behind the bone, so that this can be read. */
const run = (x, y, far, wide = 1) => runs.push({ x: Math.round(x), y, far, wide, speed: dice(0.2, 1), isBefore: Math.random() < 0.2 });

/** Blood that hits the glass: a blot with rays, from which some of it runs down. */
function blot(x, y, size) {
  const rays = Array.from({ length: 9 }, () => dice(0.55, 1.5));
  for (let j = -size * 2; j <= size * 2; j++) for (let i = -size * 2; i <= size * 2; i++) {
    const turn = (Math.atan2(j, i) / Math.PI + 1) * 4.5, a = Math.floor(turn), part = turn - a;
    if (Math.hypot(i, j) < size * (rays[a % 9] * (1 - part) + rays[(a + 1) % 9] * part)) wets(x + i, y + j, dice(0.75, 1));
  }
  for (let n = 0; n < size * 3; n++) { const a = dice(0, 6.3), far = size * dice(1.3, 3.2); wets(x + Math.cos(a) * far, y + Math.sin(a) * far, dice(0.5, 0.9)); }
  for (let n = 0; n < size / 2; n++) run(x + dice(-size, size) * 0.7, y, dice(6, 16) * size ** 0.6, size > 3 ? 2 : 1);
}
function burst(x, y, count, power) {
  for (let n = 0; n < count; n++) { const a = dice(0, 6.3), v = power * dice(0.3, 1); drops.push({ x, y, vx: Math.cos(a) * v * 1.4, vy: Math.sin(a) * v - power * 0.5, size: Math.random() ** 3 * 5, left: dice(6, 26) }); }
}
const gush = (count, power) => { for (let n = 0; n < count; n++) { const i = edges[Math.floor(dice(0, edges.length))]; burst(i % w, i / w, 1, power); } };

function step() {
  clock++;
  // The heart beats twice, and rests.
  const beat = clock % 54;
  if (beat === 0 || beat === 8) { gush(beat ? 5 : 9, 2.2); for (let n = 0; n < 2; n++) { const i = edges[Math.floor(dice(0, edges.length))]; run(i % w, i / w, 8 + dice(0, 1) ** 2 * floor * 0.6, Math.random() < 0.3 ? 2 : 1); } }
  if (Math.random() < 0.012) blot(dice(0, w), dice(0, floor * 0.8), Math.round(dice(2, 6)));
  for (let i = 0; i < wet.length; i++) if (wet[i] > 0) wet[i] -= solid[i] === BONE ? 0.012 : 0.005;

  runs = runs.filter((r) => {
    // It sticks, and slips on.
    if (Math.random() < 0.06) r.speed = Math.random() < 0.4 ? 0.04 : dice(0.3, 1.5);
    const to = r.y + r.speed;
    for (let y = Math.floor(r.y); y <= to; y++) for (let x = 0; x < r.wide; x++) wets(r.x + x, y, 0.9, r.isBefore);
    for (let x = -1; x <= r.wide; x++) for (let y = -2; y < 1; y++) if (r.wide > 1 || x === 0) wets(r.x + x, to + y, 1, r.isBefore);
    r.y = to; r.far -= r.speed;
    const x = Math.min(w - 1, Math.max(0, r.x));
    if (to < floor - pool[x]) return r.far > 0;
    pool[x] += r.wide * 0.7; swell[x] -= 0.5;
    return false;
  });
  drops = drops.filter((d) => {
    d.x += d.vx; d.y += d.vy; d.vy += 0.11;
    if (--d.left > 0) return true;
    if (d.size > 1.5) blot(Math.round(d.x), Math.round(d.y), Math.round(d.size)); else wets(d.x, d.y, 0.9);
    return false;
  });

  // The pool evens out, sways, and stands no higher than it may.
  for (let x = 0; x < w; x++) {
    const a = pool[Math.max(0, x - 1)], b = pool[Math.min(w - 1, x + 1)];
    swell[x] = (swell[x] + ((a + b) / 2 - pool[x]) * 0.4 + (deep - pool[x]) * 0.004) * 0.97;
  }
  for (let x = 0; x < w; x++) pool[x] = Math.max(1, pool[x] + swell[x]);
}

function draw() {
  const { data } = image;
  const put = (i, [r, g, b], light, a = 255) => { i *= 4; data[i] = r * light; data[i + 1] = g * light; data[i + 2] = b * light; data[i + 3] = a; };
  const RED = [226, 28, 56], WHITE = [226, 215, 192];
  const has = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? solid[y * w + x] : 0);
  data.fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, much = wet[i];
    let what = solid[i];
    if (what) {
      // Blood streams within its letters. Each dot of bone is a little different.
      if (what === BLOOD) put(i, RED, 0.74 + 0.36 * hash(x, Math.floor((y - clock * (0.1 + 0.25 * hash(x, 7))) / 4)));
      else put(i, WHITE, 0.86 + 0.14 * hash(x >> 1, y >> 1));
    } else for (let k = 1; k <= DEPTH; k++) {
      what = has(x - k, y + k);
      if (!what || (what === BONE && k > 1)) continue;
      // The top of a letter if there is nothing of it to the left, or else its side.
      const isTop = !has(x - k, y + k - 1);
      put(i, what === BLOOD ? (isTop ? [255, 118, 138] : [98, 6, 22]) : (isTop ? [255, 250, 236] : [122, 108, 88]), 1);
      break;
    }
    if (much > 0.02 && solid[i] !== BLOOD) {
      const rim = y > 0 && wet[i - w] < 0.05 ? 1.25 : x < w - 1 && wet[i + 1] < 0.05 ? 0.7 : 1;
      const a = Math.min(1, much * 5), o = i * 4, light = (0.42 + 0.5 * much) * rim * (0.9 + 0.2 * hash(x, y >> 2)), under = data[o + 3] / 255 * (1 - a);
      for (let c = 0; c < 3; c++) data[o + c] = RED[c] * light * a + data[o + c] * under;
      data[o + 3] = Math.max(data[o + 3], a * 255);
    }
  }
  for (const d of drops) { const s = d.size > 1.5 ? 1 : 0; for (let j = 0; j <= s; j++) for (let i = 0; i <= s; i++) { const x = (d.x | 0) + i, y = (d.y | 0) + j; if (x >= 0 && x < w && y >= 0 && y < h) put(y * w + x, RED, 1.1); } }
  for (let x = 0; x < w; x++) {
    // What hangs over the edge of the header.
    const hangs = hash(x >> 1, 3) ** 5 * (h - floor) * (0.75 + 0.25 * Math.sin(clock * 0.02 + (x >> 1))) + 1 + 2 * hash(x >> 2, 5);
    const surface = Math.round(floor - pool[x]);
    for (let y = Math.max(0, surface); y < Math.min(h, floor + hangs); y++) put(y * w + x, RED, y === surface ? 1.13 : (0.7 + 0.2 * hash((x + clock * 0.06) >> 2, y >> 1)));
  }
  paper.putImageData(image, 0, 0);
}

canvas.className = "gore";
canvas.setAttribute("aria-hidden", "true");
hero.querySelector(".front").before(canvas);
hero.classList.add("bleeds-out");
const begin = () => { lay(); for (let n = 0; n < (calm ? 400 : 40); n++) step(); if (!calm) gush(40, 4.5); draw(); };
begin();
let was = hero.clientWidth;
new ResizeObserver(() => { if (hero.clientWidth !== was) { was = hero.clientWidth; begin(); } }).observe(hero);

if (!calm) {
  let isSeen = true, last = 0;
  new IntersectionObserver(([e]) => { isSeen = e.isIntersecting; }).observe(canvas);
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!isSeen || hero.classList.contains("held") || now - last < STEP - 2) return;
    last = now;
    step();
    draw();
  };
  requestAnimationFrame(frame);
  hero.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a")) return;
    const box = canvas.getBoundingClientRect(), x = Math.round((e.clientX - box.left) / cell), y = Math.round((e.clientY - box.top) / cell);
    blot(x, y, 7);
    burst(x, y, 24, 3.5);
  });
}

// Roadfocus: a fictional maps-style focus timer.
// Edit ROUTES to add destinations. `minutes` is the focus time, and the farther
// the pin sits from HOME, the longer the drawn route.
const W = 1800, H = 1400;
const HOME = { name: 'Cainta', x: 240, y: 1200 };
const ROUTES = [
  { id: 'antipolo', to: 'Antipolo', x: 540,  y: 1110, minutes: 15,  stops: ['Ortigas Ext.', 'Sumulong Hwy'] },
  { id: 'tagaytay', to: 'Tagaytay', x: 820,  y: 1010, minutes: 45,  stops: ['SLEX', 'Sta. Rosa', 'Silang'] },
  { id: 'baguio',   to: 'Baguio',   x: 1000, y: 580,  minutes: 90,  stops: ['NLEX', 'Tarlac', 'Rosario', 'Kennon Road'] },
  { id: 'vigan',    to: 'Vigan',    x: 1500, y: 360,  minutes: 150, stops: ['NLEX', 'Tarlac', 'La Union', 'Ilocos Sur'] },
];

const KEY = 'roadfocus-log';
const NS = 'http://www.w3.org/2000/svg';
const $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, '0');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const km = (r) => Math.round(r.minutes * 1.1);
const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function rng(seed) {
  let s = 0;
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
function smooth(pts) { // Catmull-Rom spline as an SVG path
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`;
  }
  return d;
}
function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}
const loadLog = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const saveLog = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch {} };

/* ---------- Fictional map ---------- */
const svg = $('#map');
const defs = el('defs', {}, svg);
const pat = el('pattern', { id: 'grid', width: 80, height: 80, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(-12)' }, defs);
el('path', { d: 'M0 0H80M0 0V80', stroke: '#fff', 'stroke-width': 9, fill: 'none' }, pat);
el('path', { d: 'M0 40H80M40 0V80', stroke: '#fff', 'stroke-width': 4, fill: 'none' }, pat);

const base = el('g', {}, svg);
const big = { x: -600, y: -600, width: W + 1200, height: H + 1200 };
el('rect', { ...big, fill: '#eceee4' }, base);
el('rect', { ...big, fill: 'url(#grid)' }, base);
[[300, 700, 150, 90], [1200, 300, 180, 100], [1650, 700, 120, 160], [700, 1250, 170, 80], [1100, 850, 110, 70], [150, 300, 140, 110]]
  .forEach(([cx, cy, rx, ry]) => el('ellipse', { cx, cy, rx, ry, fill: '#cfe3c0' }, base));
const pts = (a) => a.map(([x, y]) => ({ x, y }));
el('path', { d: smooth(pts([[-100, 300], [400, 420], [700, 300], [1000, 520], [1300, 760], [1900, 900]])), fill: 'none', stroke: '#b7dcec', 'stroke-width': 70, 'stroke-linecap': 'round' }, base);
el('ellipse', { cx: 1400, cy: 1100, rx: 220, ry: 130, fill: '#b7dcec' }, base);
[[[-100, 900], [500, 860], [900, 980], [1400, 820], [1900, 860]],
 [[200, -100], [420, 500], [380, 900], [560, 1500]],
 [[900, -100], [1000, 500], [1150, 950], [1250, 1500]],
 [[1500, -100], [1450, 450], [1650, 900], [1900, 1100]],
 [[-100, 600], [600, 640], [1100, 420], [1900, 300]]].forEach((r, i) => {
  const d = smooth(pts(r));
  el('path', { d, fill: 'none', stroke: '#d9d5c4', 'stroke-width': 16, 'stroke-linecap': 'round' }, base);
  el('path', { d, fill: 'none', stroke: i % 2 ? '#fff' : '#fbe9a6', 'stroke-width': 11, 'stroke-linecap': 'round' }, base);
});
[['Maple Heights', 300, 1000], ['Old Harbor', 1280, 1190], ['Pine Ridge', 1000, 300], ['Riverside', 640, 440], ['Northgate', 1500, 180], ['Cedar Park', 330, 720]]
  .forEach(([t, x, y]) => { const e = el('text', { x, y, class: 'district' }, base); e.textContent = t; });

const routeLayer = el('g', {}, svg);
const strokeAttrs = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const casing = el('path', { ...strokeAttrs, stroke: '#fff' }, routeLayer);
const main = el('path', { ...strokeAttrs, stroke: '#0f5a3c' }, routeLayer);
const done = el('path', { ...strokeAttrs, stroke: '#9aa59d' }, routeLayer);
const stopsLayer = el('g', {}, svg);
const pinsLayer = el('g', {}, svg);
const scalers = []; // map objects that keep a constant on-screen size

const homeG = el('g', {}, pinsLayer);
el('circle', { r: 9, fill: '#2a7de1', stroke: '#fff', 'stroke-width': 3.5 }, homeG);
el('text', { x: 14, y: 5 }, homeG).textContent = HOME.name;
scalers.push({ g: homeG, x: HOME.x, y: HOME.y });

const pinEls = {};
ROUTES.forEach((r) => {
  const g = el('g', { class: 'pin' }, pinsLayer);
  el('path', { d: 'M0 0C-9-13-14-20-14-28A14 14 0 1 1 14-28C14-20 9-13 0 0Z', fill: '#0f5a3c', stroke: '#fff', 'stroke-width': 2.5 }, g);
  el('circle', { cy: -28, r: 5, fill: '#fff' }, g);
  el('text', { x: 20, y: -22 }, g).textContent = `${r.to}, ${r.minutes} min`;
  g.addEventListener('click', () => { if (state === 'browse' || state === 'preview') select(r.id); });
  scalers.push({ g, x: r.x, y: r.y });
  pinEls[r.id] = g;
});

const carG = el('g', {}, svg);
el('circle', { r: 19, fill: '#f5c518', stroke: '#2b2f33', 'stroke-width': 2.5 }, carG);
el('path', { d: 'M0-12L10 11L0 5L-10 11Z', fill: '#2b2f33' }, carG);
carG.style.display = 'none';

/* ---------- State ---------- */
let route = null, geo = null, state = 'browse'; // browse | preview | driving | paused | arrived
let total = 0, remaining = 0, endAt = 0, drawn = 1, heading = null, cam = null;
let stopEls = [];

function buildRoute() {
  const O = HOME, D = route, n = route.stops.length;
  const dx = D.x - O.x, dy = D.y - O.y, dist = Math.hypot(dx, dy);
  const nx = -dy / dist, ny = dx / dist, rand = rng(route.id);
  const wps = route.stops.map((name, i) => {
    const f = (i + 1) / (n + 1), off = (i % 2 ? -1 : 1) * (0.07 + rand() * 0.09) * dist;
    return { name, x: O.x + dx * f + nx * off, y: O.y + dy * f + ny * off };
  });
  const d = smooth([O, ...wps, D]);
  [casing, main, done].forEach((p) => p.setAttribute('d', d));
  const L = main.getTotalLength(), step = 6, samples = [];
  for (let l = 0; l < L; l += step) samples.push(main.getPointAtLength(l));
  samples.push(main.getPointAtLength(L));
  const fr = wps.map((w) => {
    let best = 0, bd = Infinity;
    samples.forEach((s, i) => { const k = Math.hypot(s.x - w.x, s.y - w.y); if (k < bd) { bd = k; best = i; } });
    return Math.min(1, (best * step) / L);
  });
  geo = {
    L, fr: [0, ...fr, 1], names: [HOME.name, ...route.stops, route.to],
    box: {
      minx: Math.min(...samples.map((s) => s.x)), maxx: Math.max(...samples.map((s) => s.x)),
      miny: Math.min(...samples.map((s) => s.y)), maxy: Math.max(...samples.map((s) => s.y)),
    },
  };
  stopsLayer.innerHTML = ''; stopEls = [];
  wps.forEach((w) => {
    const g = el('g', {}, stopsLayer);
    el('circle', { r: 7, fill: '#fff', stroke: '#0f5a3c', 'stroke-width': 3.5 }, g);
    el('text', { x: 12, y: -8 }, g).textContent = w.name;
    stopEls.push({ g, x: w.x, y: w.y });
  });
}

function select(id) {
  route = ROUTES.find((r) => r.id === id);
  buildRoute(); drawn = 0; heading = null;
  setState('preview');
}
function back() {
  route = null; geo = null;
  [casing, main, done].forEach((p) => p.removeAttribute('d'));
  stopsLayer.innerHTML = ''; stopEls = []; carG.style.display = 'none';
  setState('browse');
}
function start()  { total = route.minutes * 60000; remaining = total; resume(); }
function resume() { endAt = Date.now() + remaining; setState('driving'); }
function pause()  { remaining = endAt - Date.now(); setState('paused'); }
function arrive() {
  remaining = 0;
  const log = loadLog();
  log.unshift({ to: route.to, minutes: route.minutes, at: Date.now() });
  saveLog(log.slice(0, 50));
  setState('arrived');
}
function progress() {
  if (!route) return 0;
  if (state === 'arrived') return 1;
  if (state === 'driving') return Math.min(1, 1 - (endAt - Date.now()) / total);
  if (state === 'paused') return 1 - remaining / total;
  return 0;
}

function setState(s) {
  state = s;
  document.body.dataset.state = s;
  Object.entries(pinEls).forEach(([id, g]) => g.classList.toggle('dim', !!route && route.id !== id));
  renderSide();
  paint();
}

/* ---------- Sidebar ---------- */
function destItems(q = '') {
  const list = ROUTES.filter((r) => r.to.toLowerCase().includes(q.trim().toLowerCase()));
  return list.length
    ? list.map((r) => `<button class="dest" data-id="${r.id}"><b>${r.to}</b><span>${r.minutes} min, ${km(r)} km</span></button>`).join('')
    : '<p class="meta">No destinations match.</p>';
}

function renderSide() {
  const log = loadLog();
  const side = $('#side');
  if (state === 'browse') {
    const recent = log.length
      ? log.slice(0, 5).map((e) => `<li>${HOME.name} to ${e.to}, ${e.minutes} min, ${new Date(e.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</li>`).join('')
      : '<li>No trips yet. Pick a destination to start.</li>';
    side.innerHTML = `<h2>Where to?</h2>
      <p class="meta">${log.length} ${log.length === 1 ? 'trip' : 'trips'} completed</p>
      <input id="q" type="search" placeholder="Search destinations" aria-label="Search destinations">
      <div id="dest-list">${destItems()}</div>
      <h3>Recent arrivals</h3><ul id="log">${recent}</ul>`;
    return;
  }
  const steps = `<ol class="steps">${geo.names.map((n, i) =>
    `<li data-f="${geo.fr[i]}"><i></i><span>${n}</span><em>${Math.round(geo.fr[i] * route.minutes)} min</em></li>`).join('')}</ol>`;
  const ctl = {
    preview: [['go', 'Start driving', 'primary']],
    driving: [['pause', 'Pull over', 'primary'], ['turn', 'Turn back', '']],
    paused:  [['go', 'Keep driving', 'primary'], ['turn', 'Turn back', '']],
    arrived: [['back', 'Plan a new trip', 'primary']],
  }[state].map(([a, l, c]) => `<button class="btn ${c}" data-act="${a}">${l}</button>`).join('');

  if (state === 'preview') {
    side.innerHTML = `<button class="link" data-act="back">Back to destinations</button>
      <h2>${route.to}</h2>
      <p class="meta">${route.minutes} min, ${km(route)} km</p>
      <p class="meta">Leave now, arrive ${clock(Date.now() + route.minutes * 60000)}</p>
      ${steps}<div id="controls">${ctl}</div>`;
  } else if (state === 'arrived') {
    side.innerHTML = `<h2>You arrived in ${route.to}</h2>
      <p class="meta">${route.minutes} minutes of focus done.</p>${steps}<div id="controls">${ctl}</div>`;
  } else {
    side.innerHTML = `<h2>Heading to ${route.to}</h2><p class="meta" id="eta"></p>${steps}<div id="controls">${ctl}</div>`;
  }
}

$('#side').addEventListener('click', (e) => {
  const card = e.target.closest('[data-id]');
  if (card) return select(card.dataset.id);
  const act = e.target.dataset.act;
  if (act === 'go') state === 'preview' ? start() : resume();
  if (act === 'pause') pause();
  if (act === 'back') back();
  if (act === 'turn' && confirm('Turn back? This trip won\u2019t be logged.')) back();
});
$('#side').addEventListener('input', (e) => {
  if (e.target.id === 'q') $('#dest-list').innerHTML = destItems(e.target.value);
});

/* ---------- HUD ---------- */
function paint() {
  if (!route) { document.title = 'Roadfocus'; return; }
  const p = progress();
  const rem = state === 'driving' ? Math.max(0, endAt - Date.now())
    : state === 'paused' ? remaining
    : state === 'arrived' ? 0 : route.minutes * 60000;
  $('#route-name').textContent = `${HOME.name} to ${route.to}`;
  $('#clock').textContent = fmt(rem);
  const next = geo.names[geo.fr.findIndex((f) => f > p)];
  $('#next').textContent = {
    preview: `${route.minutes} min, ${km(route)} km`,
    driving: `Next: ${next}`,
    paused: 'Pulled over',
    arrived: 'Arrived',
  }[state];
  document.querySelectorAll('.steps li').forEach((li) => li.classList.toggle('done', +li.dataset.f <= p));
  const eta = $('#eta');
  if (eta) eta.textContent = state === 'paused'
    ? `Paused, ${Math.ceil(rem / 60000)} min left`
    : `${Math.ceil(rem / 60000)} min left, arrive ${clock(Date.now() + rem)}`;
  document.title = state === 'driving' ? `${fmt(rem)} - Roadfocus` : 'Roadfocus';
}
setInterval(() => {
  if (state === 'driving' && endAt - Date.now() <= 0) arrive();
  paint();
}, 250);

/* ---------- Camera + render loop ---------- */
let vw = 1, vh = 1;
const wrap = $('#map-wrap');
const measure = () => { const b = wrap.getBoundingClientRect(); vw = b.width || 1; vh = b.height || 1; };
new ResizeObserver(measure).observe(wrap); measure();

const allBox = (() => {
  const xs = [HOME.x, ...ROUTES.map((r) => r.x)], ys = [HOME.y, ...ROUTES.map((r) => r.y)];
  return { minx: Math.min(...xs), maxx: Math.max(...xs), miny: Math.min(...ys), maxy: Math.max(...ys) };
})();
function fit(b, padding) {
  const w = b.maxx - b.minx + padding * 2, h = b.maxy - b.miny + padding * 2;
  return { x: (b.minx + b.maxx) / 2, y: (b.miny + b.maxy) / 2, z: Math.min(vw / w, vh / h, 1.6) };
}

function frame() {
  requestAnimationFrame(frame);
  let pos = null;
  if (route) {
    const p = progress(), L = geo.L, l = p * L;
    pos = main.getPointAtLength(l);
    const a = main.getPointAtLength(Math.min(L, l + 12)), b = l + 12 > L ? main.getPointAtLength(Math.max(0, L - 12)) : pos;
    const target = l + 12 > L ? Math.atan2(a.y - b.y, a.x - b.x) : Math.atan2(a.y - pos.y, a.x - pos.x);
    const deg = (target * 180) / Math.PI + 90;
    if (heading === null) heading = deg;
    else heading += (((deg - heading + 540) % 360) - 180) * 0.2;
    drawn += (1 - drawn) * 0.05;
    const dash = (v) => `${v} ${L + 20}`;
    casing.setAttribute('stroke-dasharray', dash(drawn * L));
    main.setAttribute('stroke-dasharray', dash(drawn * L));
    done.setAttribute('stroke-dasharray', dash(Math.min(l, drawn * L)));
  }

  const t = (state === 'driving' || state === 'paused') && pos ? { x: pos.x, y: pos.y, z: 1.4 }
    : route ? fit(geo.box, 150) : fit(allBox, 170);
  if (!cam) cam = { ...t };
  const k = reduced ? 1 : 0.09;
  cam.x += (t.x - cam.x) * k; cam.y += (t.y - cam.y) * k; cam.z += (t.z - cam.z) * k;

  const z = cam.z, w = vw / z, h = vh / z;
  svg.setAttribute('viewBox', `${cam.x - w / 2} ${cam.y - h / 2} ${w} ${h}`);
  [...scalers, ...stopEls].forEach((s) => s.g.setAttribute('transform', `translate(${s.x} ${s.y}) scale(${1 / z})`));
  casing.setAttribute('stroke-width', 11 / z);
  main.setAttribute('stroke-width', 7 / z);
  done.setAttribute('stroke-width', 7 / z);
  carG.style.display = pos ? '' : 'none';
  if (pos) carG.setAttribute('transform', `translate(${pos.x} ${pos.y}) rotate(${heading}) scale(${1 / z})`);
}

setState('browse');
requestAnimationFrame(frame);

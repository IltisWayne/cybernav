{
// ───────────────────────── Konfiguration ─────────────────────────
const PROFILES = {
  car:  { label: 'AUTO', osrm: 'routed-car',  simSpeed: 13.9, far: 800, near: 250, now: 50 },
  bike: { label: 'RAD',  osrm: 'routed-bike', simSpeed: 5.5,  far: 300, near: 120, now: 25 },
  foot: { label: 'FUSS', osrm: 'routed-foot', simSpeed: 1.5,  far: 150, near: 60,  now: 15 }
};
const ROUTE_URL = (p, a, b) =>
  `https://routing.openstreetmap.de/${PROFILES[p].osrm}/route/v1/driving/${a[0]},${a[1]};${b[0]},${b[1]}?overview=full&geometries=geojson&steps=true`;
const SEARCH_URL = (q, near) =>
  `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lang=de&limit=7` + (near ? `&lat=${near[1]}&lon=${near[0]}` : '');
const REVERSE_URL = (p) => `https://photon.komoot.io/reverse?lon=${p[0]}&lat=${p[1]}&lang=de`;
const OFF_ROUTE_M = 45, REROUTE_PAUSE_MS = 15000, ARRIVE_M = 25;

// ───────────────────────── Hilfsfunktionen ─────────────────────────
const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('nn.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('nn.' + k, JSON.stringify(v)); } catch {} }
};
const R = 6371000, rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;
function dist(a, b) {
  const dLat = rad(b[1] - a[1]), dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function bearing(a, b) {
  const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1]));
  const x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0]));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}
// Projektion eines Punktes auf ein Segment (lokal eben, reicht für kurze Segmente)
function project(p, a, b) {
  const k = Math.cos(rad(p[1]));
  const ax = a[0] * k, ay = a[1], bx = b[0] * k, by = b[1], px = p[0] * k, py = p[1];
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
  t = Math.max(0, Math.min(1, t));
  const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return { q, t, d: dist(p, q) };
}
function fmtDist(m) {
  if (m >= 10000) return Math.round(m / 1000) + ' km';
  if (m >= 950) return (m / 1000).toFixed(1).replace('.', ',') + ' km';
  if (m >= 100) return Math.round(m / 50) * 50 + ' m';
  return Math.max(0, Math.round(m / 10) * 10) + ' m';
}
function fmtDur(s) {
  const m = Math.round(s / 60);
  return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0');
}
function fmtClock(sFromNow) {
  const d = new Date(Date.now() + sFromNow * 1000);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
async function getJSON(url, ms = 12000) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
let toastT;
function toast(msg, ms = 2600) {
  const el = $('toast'); el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hidden'), ms);
}
function show(id, on) {
  const el = $(id);
  if (on && el.classList.contains('hidden')) { el.classList.remove('hidden', 'show'); void el.offsetWidth; el.classList.add('show'); }
  if (!on) el.classList.add('hidden');
}
function placeName(f) {
  const p = f.properties || {};
  const street = p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : '';
  const title = p.name || street || p.city || 'Markierter Ort';
  const sub = [p.name ? street : '', p.postcode, p.city || p.county, p.country !== 'Deutschland' ? p.country : '']
    .filter((x) => x && x !== title).join(', ');
  return { title, sub };
}


// ───────────────────────── Umgebung: Handy oder Auto-Display ─────────────────────────
const CAR = location.hash === '#car' || !!window.NeonCar;
const Cap = window.Capacitor;
const NATIVE = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
const plugin = (name) => (!CAR && NATIVE && Cap.registerPlugin ? Cap.registerPlugin(name) : null);
const TTS = plugin('TextToSpeech');
const CarLink = plugin('CarLink');
let theme = THEMES[store.get('theme', 'neon')] ? store.get('theme', 'neon') : 'neon';
let mode = '';
function setMode(m) { mode = m; document.body.className = (CAR ? 'car ' : '') + 'theme-' + theme + (m ? ' ' + m : ''); }
setMode('');

// ───────────────────────── Sprachausgabe ─────────────────────────
let muted = store.get('muted', false);
function say(text) {
  if (!text) return;
  if (CAR) { try { window.NeonCar.speak(text); } catch {} return; } // Stummschalten regelt das Auto-Display selbst
  if (muted) return;
  if (TTS) { TTS.speak({ text, lang: 'de-DE', rate: 1.0, queueStrategy: 0 }).catch(() => {}); return; }
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; speechSynthesis.speak(u);
  }
}
function carEvent(o) { if (CAR) try { window.NeonCar.event(JSON.stringify(o)); } catch {} }

// ───────────────────────── Manöver-Texte ─────────────────────────
// ───────────────────────── Manöver-Texte ─────────────────────────
const MOD = { uturn: 'wenden', 'sharp right': 'scharf rechts', right: 'rechts', 'slight right': 'leicht rechts',
  straight: 'geradeaus', 'slight left': 'leicht links', left: 'links', 'sharp left': 'scharf links' };
function instruction(step) {
  const m = step.maneuver, mod = MOD[m.modifier] || '', name = step.name || step.ref || '';
  const on = name ? ` auf ${name}` : '';
  switch (m.type) {
    case 'depart': return 'Losfahren' + on;
    case 'arrive': return 'Ziel erreicht';
    case 'roundabout': case 'rotary':
      return m.exit ? `Im Kreisverkehr die ${m.exit}. Ausfahrt nehmen${on}` : 'In den Kreisverkehr fahren';
    case 'exit roundabout': case 'exit rotary': return 'Kreisverkehr verlassen' + on;
    case 'fork': return `An der Gabelung ${mod} halten${on}`;
    case 'end of road': return `Am Straßenende ${mod} abbiegen${on}`;
    case 'merge': return 'Einfädeln' + on;
    case 'on ramp': return `Auffahrt ${mod} nehmen${on}`.replace('  ', ' ');
    case 'off ramp': return `Ausfahrt ${mod} nehmen${step.destinations ? ' Richtung ' + step.destinations : on}`.replace('  ', ' ');
    default:
      if (m.modifier === 'uturn') return 'Wenden' + on;
      if (!mod || m.modifier === 'straight') return 'Geradeaus weiter' + on;
      if (m.type === 'turn') return `${mod[0].toUpperCase() + mod.slice(1)} abbiegen${on}`;
      return `${mod[0].toUpperCase() + mod.slice(1)} halten${on}`;
  }
}
const ANGLE = { straight: 0, 'slight right': 40, right: 90, 'sharp right': 135, 'slight left': -40, left: -90, 'sharp left': -135 };
function iconSVG(step) {
  const m = step.maneuver;
  const head = (x, y, a) => {
    const r = rad(a), p = (dx, dy) => `${x + dx * Math.cos(r) - dy * Math.sin(r)},${y + dx * Math.sin(r) + dy * Math.cos(r)}`;
    return `<polygon class="head" points="${p(0, -14)} ${p(12, 6)} ${p(-12, 6)}"/>`;
  };
  if (m.type === 'arrive') return `<path d="M50 14 L80 50 L50 86 L20 50 Z"/><path class="ghost" d="M50 34 L64 50 L50 66 L36 50 Z"/>`;
  if (m.type === 'roundabout' || m.type === 'rotary') {
    return `<circle cx="50" cy="48" r="16"/><path d="M50 92 L50 64"/>` +
      `<path class="ghost" d="M50 32 L50 18"/><path d="M62 37 L76 23"/>${head(78, 21, 45)}`;
  }
  if (m.modifier === 'uturn') return `<path d="M64 90 L64 40 A16 16 0 0 0 32 40 L32 62"/>${head(32, 70, 180)}`;
  const a = ANGLE[m.modifier] ?? 0;
  const ex = 50 + 34 * Math.sin(rad(a)), ey = 50 - 34 * Math.cos(rad(a));
  return `<path d="M50 92 L50 50 L${ex.toFixed(1)} ${ey.toFixed(1)}"/>${head(ex, ey, a)}`;
}
const LANE_ANGLE = { ...ANGLE, uturn: 180, none: 0 };
function laneSVG(lane, modifier) {
  const ind = lane.indications || ['none'];
  const pick = lane.valid && ind.includes(modifier) ? modifier : ind[0];
  const a = LANE_ANGLE[pick] ?? 0;
  if (a === 180) return '<svg viewBox="0 0 40 50"><path d="M26 46 L26 20 A8 8 0 0 0 10 20 L10 30"/></svg>';
  const ex = 20 + 14 * Math.sin(rad(a)), ey = 22 - 14 * Math.cos(rad(a));
  return `<svg viewBox="0 0 40 50"><path d="M20 46 L20 22 L${ex.toFixed(1)} ${ey.toFixed(1)}"/></svg>`;
}

// ───────────────────────── Karte ─────────────────────────
const map = new maplibregl.Map({
  container: 'map', style: THEMES[theme].style(),
  center: store.get('center', [10.0, 51.2]), zoom: store.get('zoom', CAR ? 14 : 5),
  pitch: CAR ? 45 : 0, attributionControl: false, maxPitch: 70, fadeDuration: 0
});
map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
map.on('error', (e) => { if (/tiles|fonts|Failed to fetch/i.test(String(e?.error?.message))) toast('Kartendaten nicht erreichbar'); });

const meEl = document.createElement('div');
meEl.className = 'me';
meEl.innerHTML = THEMES[theme].me;
const meMarker = new maplibregl.Marker({ element: meEl, rotationAlignment: 'map', pitchAlignment: 'map' });
const goalEl = document.createElement('div'); goalEl.innerHTML = THEMES[theme].goal;
const goalMarker = new maplibregl.Marker({ element: goalEl });

// Routenlinie: wird nach jedem Stilwechsel neu angelegt
function addRouteLayers() {
  if (map.getSource('route')) return;
  const R2 = THEMES[theme].route;
  map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'route-glow', type: 'line', source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': R2.glow, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 9, 18, 30], 'line-blur': R2.glowBlur, 'line-opacity': R2.glowOpacity } });
  map.addLayer({ id: 'route-core', type: 'line', source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': R2.core, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 18, 11] } });
  map.addLayer({ id: 'route-flow', type: 'line', source: 'route',
    layout: { 'line-cap': 'butt', 'line-join': 'round' },
    paint: { 'line-color': R2.flow, 'line-opacity': R2.flowOpacity, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 18, 3], 'line-dasharray': [0, 4, 3] } });
  if (state.route) setRouteLine(state.route.geometry);
}
map.on('style.load', addRouteLayers);
map.on('load', () => { addRouteLayers(); animateFlow(); });
function setRouteLine(geometry) {
  map.getSource('route')?.setData(geometry ? { type: 'Feature', geometry, properties: {} } : { type: 'FeatureCollection', features: [] });
}

// Laufende Striche auf der Route
const DASH = [[0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5]];
function animateFlow() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let i = 0;
  setInterval(() => { if (state.route && map.getLayer('route-flow')) map.setPaintProperty('route-flow', 'line-dasharray', DASH[i = (i + 1) % DASH.length]); }, 90);
}

// ───────────────────────── Zustand ─────────────────────────
const state = {
  profile: store.get('profile', 'car'),
  pos: null, heading: 0, speed: 0,
  dest: null, destLabel: null,
  route: null, // {coords, cum, total, duration, steps, stepStart, geometry}
  nav: false, carNav: false, follow: true, zoomOffset: 0,
  idx: 0, offCount: 0, lastReroute: 0, rerouting: false, pendingStart: false,
  spoken: {}, lastK: -1, toStep: Infinity, sim: 0, simD: 0,
  area: { l: 0, t: 0, r: 0, b: 0 }
};
let fix = null; // letzte ausgewertete Position auf der Route

// ───────────────────────── Stil umschalten ─────────────────────────
function setTheme(name, fromCar) {
  if (!THEMES[name] || name === theme) return;
  theme = name; store.set('theme', name);
  setMode(mode);
  meEl.innerHTML = THEMES[name].me;
  goalEl.innerHTML = THEMES[name].goal;
  $('btnTheme').textContent = THEMES[name].label;
  map.setStyle(THEMES[name].style(), { diff: false });
  if (!CAR) {
    syncPlaces();
    if (carOn && !fromCar) CarLink.send({ json: JSON.stringify({ type: 'theme', name }) }).catch(() => {});
  }
}
$('btnProfile').textContent = PROFILES[state.profile].label;
$('btnTheme').textContent = THEMES[theme].label;

// ───────────────────────── Position ─────────────────────────
let lastFix = null;
function onPosition(lng, lat, opts = {}) {
  const p = [lng, lat];
  if (opts.heading != null) state.heading = opts.heading;
  else if (lastFix && dist(lastFix, p) > 4) state.heading = bearing(lastFix, p);
  if (!lastFix || dist(lastFix, p) > 4) lastFix = p;
  state.speed = opts.speed ?? state.speed;
  const first = !state.pos;
  state.pos = p;
  if (!meMarker._map) meMarker.setLngLat(p).addTo(map);
  $('spd').textContent = Math.round((state.speed || 0) * 3.6);
  if (first) { $('carIdle').classList.remove('nogps'); if (!state.dest && !CAR) map.jumpTo({ center: p, zoom: 15 }); }
  if (state.nav) navUpdate();
  else {
    fix = null;
    if (state.dest && !state.route && !state.rerouting && Date.now() - state.lastReroute > 10000) {
      calcRoute(!CAR).then((ok) => { if (ok && state.pendingStart) startNav(); });
    }
  }
}
function startGPS() {
  if (!('geolocation' in navigator)) { toast('Kein GPS verfügbar'); return; }
  navigator.geolocation.watchPosition(
    (g) => {
      if (state.sim) return;
      const c = g.coords;
      onPosition(c.longitude, c.latitude, { heading: c.speed > 1 && c.heading != null && !isNaN(c.heading) ? c.heading : null, speed: c.speed ?? 0 });
    },
    (e) => toast(e.code === 1 ? 'Standortzugriff verweigert' : 'GPS-Signal fehlt'),
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
  );
}

// ───────────────────────── Flüssige Kamera ─────────────────────────
// Zwischen den GPS-Meldungen (ca. 1 pro Sekunde) wird die Position entlang der Route
// vorausberechnet und jedes Bild weich nachgeführt.
function pointAt(rt, d) {
  const c = rt.coords, cum = rt.cum;
  if (d <= 0) return c[0];
  if (d >= rt.total) return c[c.length - 1];
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
  const t = (d - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
  return [c[lo][0] + (c[hi][0] - c[lo][0]) * t, c[lo][1] + (c[hi][1] - c[lo][1]) * t];
}
function offset(p, brg, m) {
  const r = rad(brg);
  return [p[0] + (m * Math.sin(r)) / (111320 * Math.cos(rad(p[1]))), p[1] + (m * Math.cos(r)) / 110540];
}
const ZOOM_BY_KMH = [[0, 17.4], [30, 17.4], [50, 16.9], [80, 16.2], [110, 15.6], [140, 15.1]];
function zoomFor(kmh) {
  for (let i = 1; i < ZOOM_BY_KMH.length; i++) {
    const [k1, z1] = ZOOM_BY_KMH[i - 1], [k2, z2] = ZOOM_BY_KMH[i];
    if (kmh <= k2) return z1 + (z2 - z1) * ((kmh - k1) / (k2 - k1));
  }
  return ZOOM_BY_KMH[ZOOM_BY_KMH.length - 1][1];
}
const cam = { along: null, p: null, brg: 0, zoom: 16.5, last: 0, hold: 0, n: 0 };
function camPadding() {
  const el = map.getContainer(), h = el.clientHeight;
  if (!CAR) return { top: h * 0.42, bottom: 90, left: 0, right: 0 };
  const a = state.area, vis = h - a.t - a.b;
  return { top: a.t + vis * 0.38, bottom: a.b + 10, left: a.l, right: a.r };
}
function frame(now) {
  requestAnimationFrame(frame);
  const dtf = cam.last ? Math.min(0.1, (now - cam.last) / 1000) : 0.016;
  cam.last = now;
  if (!state.pos) return;
  const rt = state.route;
  const speed = state.speed || 0;
  let target, tgtBrg;
  if (state.nav && rt && fix && fix.off < 30) {
    const pred = Math.min(rt.total, fix.along + speed * Math.min(2, (now - fix.t) / 1000));
    if (cam.along == null || Math.abs(pred - cam.along) > 150) cam.along = pred;
    else cam.along += (pred - cam.along) * (1 - Math.exp(-dtf / 0.25));
    target = pointAt(rt, cam.along);
    tgtBrg = cam.along < rt.total - 5 ? bearing(target, pointAt(rt, cam.along + 30)) : state.heading;
    cam.p = target;
  } else {
    cam.along = null;
    const dt = fix ? Math.min(2, (now - fix.t) / 1000) : 0;
    target = speed > 1.5 && fix ? offset(state.pos, state.heading, speed * dt) : state.pos;
    cam.p = cam.p ? [cam.p[0] + (target[0] - cam.p[0]) * (1 - Math.exp(-dtf / 0.3)), cam.p[1] + (target[1] - cam.p[1]) * (1 - Math.exp(-dtf / 0.3))] : target;
    tgtBrg = state.heading;
  }
  const d = ((tgtBrg - cam.brg + 540) % 360) - 180;
  cam.brg = (cam.brg + d * (1 - Math.exp(-dtf / 0.5)) + 360) % 360;
  meMarker.setLngLat(cam.p).setRotation(cam.brg);

  if (state.follow && (state.nav || CAR) && now > cam.hold) {
    const kmh = speed * 3.6;
    let zt = zoomFor(kmh) + (state.nav && state.toStep < 250 && kmh < 70 ? 0.4 : 0) + state.zoomOffset - (CAR ? 0.6 : 0);
    if (!state.nav) zt = 16 + state.zoomOffset;
    cam.zoom += (zt - cam.zoom) * (1 - Math.exp(-dtf / 1.2));
    map.jumpTo({ center: cam.p, bearing: cam.brg, zoom: cam.zoom, pitch: CAR ? 50 : 58, padding: camPadding() });
  }
  if (state.nav && ++cam.n % 3 === 0) drawRadar(now);
}
requestAnimationFrame(frame);

// ───────────────────────── Radar-Minimap ─────────────────────────
const radar = $('radar'), rctx = radar.getContext('2d');
function drawRadar(now) {
  if (radar.offsetParent === null || !cam.p) return;
  const dpr = devicePixelRatio || 1, S = radar.clientWidth;
  if (radar.width !== Math.round(S * dpr)) { radar.width = radar.height = Math.round(S * dpr); }
  const c = rctx, r = S / 2, RANGE = state.speed > 20 ? 1500 : 700;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, S, S);
  c.save();
  c.beginPath(); c.arc(r, r, r - 1, 0, Math.PI * 2); c.clip();
  const T = THEMES[theme].radar;
  c.fillStyle = T.bg; c.fillRect(0, 0, S, S);
  c.strokeStyle = T.grid; c.lineWidth = 1;
  [0.33, 0.66].forEach((f) => { c.beginPath(); c.arc(r, r, r * f, 0, Math.PI * 2); c.stroke(); });
  c.beginPath(); c.moveTo(r, 0); c.lineTo(r, S); c.moveTo(0, r); c.lineTo(S, r); c.stroke();
  // Abtaststrahl
  const sweep = (now / 1000 * 1.4) % (Math.PI * 2);
  const g = T.sweep && c.createConicGradient ? c.createConicGradient(sweep - 0.9, r, r) : null;
  if (g) {
    g.addColorStop(0, `rgba(${T.sweep},0)`); g.addColorStop(0.14, `rgba(${T.sweep},.28)`); g.addColorStop(0.145, `rgba(${T.sweep},0)`);
    c.fillStyle = g; c.fillRect(0, 0, S, S);
  }
  // Route relativ zur Fahrtrichtung
  const p0 = cam.p, k = Math.cos(rad(p0[1])), br = rad(cam.brg), sc = r / RANGE;
  const toXY = (q) => {
    const x = (q[0] - p0[0]) * 111320 * k, y = (q[1] - p0[1]) * 110540;
    return [r + (x * Math.cos(br) - y * Math.sin(br)) * sc, r - (x * Math.sin(br) + y * Math.cos(br)) * sc];
  };
  const rt = state.route;
  if (rt) {
    c.strokeStyle = T.route; c.lineWidth = 2.5; c.shadowColor = T.route; c.shadowBlur = T.glow ? 6 : 0;
    c.beginPath();
    const from = Math.max(0, state.idx - 20), to = Math.min(rt.coords.length, state.idx + 600);
    for (let i = from; i < to; i++) { const [x, y] = toXY(rt.coords[i]); i === from ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.stroke(); c.shadowBlur = 0;
    if (state.dest) {
      const [x, y] = toXY(state.dest);
      if (Math.hypot(x - r, y - r) < r) { c.fillStyle = T.dest; c.fillRect(x - 4, y - 4, 8, 8); }
    }
  }
  if (T.compass) { // Kompass: Norden dreht mit der Karte
    const nx = r - Math.sin(br) * (r - 12), ny = r - Math.cos(br) * (r - 12);
    c.fillStyle = '#d9573f'; c.font = '800 13px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('N', nx, ny);
  }
  c.restore();
  c.fillStyle = T.me;
  c.beginPath(); c.moveTo(r, r - 7); c.lineTo(r + 5, r + 6); c.lineTo(r, r + 3); c.lineTo(r - 5, r + 6); c.closePath(); c.fill();
  c.strokeStyle = T.ring; c.lineWidth = 1.5;
  c.beginPath(); c.arc(r, r, r - 1, 0, Math.PI * 2); c.stroke();
}

// ───────────────────────── Orte: Zuhause, Arbeit, letzte Ziele ─────────────────────────
let places = store.get('places', {});
function syncPlaces() {
  if (CarLink) CarLink.setPlaces({ json: JSON.stringify({ home: places.home || null, work: places.work || null, recent: store.get('recent', []), profile: state.profile, theme }) }).catch(() => {});
}
function updChips() {
  $('goHome').classList.toggle('unset', !places.home);
  $('goWork').classList.toggle('unset', !places.work);
  const same = (pl) => pl && state.dest && pl.p[0] === state.dest[0] && pl.p[1] === state.dest[1];
  $('saveHome').classList.toggle('on', !!same(places.home));
  $('saveWork').classList.toggle('on', !!same(places.work));
}
function goPlace(key) {
  const pl = places[key];
  if (!pl) { toast('Noch nicht gespeichert: Ziel suchen und in der Vorschau festlegen', 3500); return; }
  chooseDest(pl.p, { title: pl.title, sub: pl.sub }, false);
}
function savePlace(key) {
  if (!state.dest) return;
  places[key] = { p: state.dest, title: state.destLabel.title, sub: state.destLabel.sub || '' };
  store.set('places', places); syncPlaces(); updChips();
  toast(key === 'home' ? 'Als Zuhause gespeichert' : 'Als Arbeit gespeichert');
}

// ───────────────────────── Suche ─────────────────────────
let searchT, searchSeq = 0;
function li(title, sub, onClick) {
  const el = document.createElement('li');
  const b = document.createElement('b'); b.textContent = title;
  const s = document.createElement('span'); s.textContent = sub || '';
  el.append(b, s); el.addEventListener('click', onClick); return el;
}
function showRecent() {
  const list = $('results'); list.replaceChildren();
  const rec = store.get('recent', []);
  if (!rec.length) return;
  const h = document.createElement('li'); h.className = 'head'; h.textContent = 'LETZTE ZIELE'; list.append(h);
  rec.forEach((r) => list.append(li(r.title, r.sub, () => chooseDest(r.p, r))));
}
async function runSearch() {
  const q = $('q').value.trim(), list = $('results');
  if (q.length < 3) { if (!q) showRecent(); else list.replaceChildren(); return; }
  const seq = ++searchSeq;
  try {
    const data = await getJSON(SEARCH_URL(q, state.pos || map.getCenter().toArray()));
    if (seq !== searchSeq) return;
    list.replaceChildren();
    if (!data.features.length) { list.append(li('Nichts gefunden', 'Andere Schreibweise versuchen', () => {})); return; }
    data.features.forEach((f) => {
      const n = placeName(f);
      list.append(li(n.title, n.sub, () => chooseDest(f.geometry.coordinates, n)));
    });
  } catch { if (seq === searchSeq) toast('Suche nicht erreichbar'); }
}
async function pickPoint(p) {
  let n = { title: 'Markierter Ort', sub: p[1].toFixed(5) + ', ' + p[0].toFixed(5) };
  chooseDest(p, n, false);
  try {
    const d = await getJSON(REVERSE_URL(p), 6000);
    if (d.features?.[0] && state.dest === p) { n = placeName(d.features[0]); state.destLabel = n; $('destName').textContent = n.title; }
  } catch {}
}

// ───────────────────────── Route ─────────────────────────
async function chooseDest(p, label, remember = true) {
  $('results').replaceChildren(); $('q').blur();
  state.dest = p; state.destLabel = label; state.route = null; setRouteLine(null);
  goalMarker.setLngLat(p).addTo(map);
  $('destName').textContent = label.title;
  if (remember) {
    const rec = store.get('recent', []).filter((r) => r.title !== label.title);
    rec.unshift({ title: label.title, sub: label.sub, p }); store.set('recent', rec.slice(0, 6)); syncPlaces();
  }
  updChips();
  if (CAR) return calcRoute(false);
  setMode('preview');
  show('top', false); show('preview', true);
  ['pvTime', 'pvDist', 'pvEta'].forEach((id) => $(id).textContent = '…');
  if (!state.pos) { toast('Warte auf GPS-Position …'); map.flyTo({ center: p, zoom: 15 }); return false; }
  return calcRoute(true);
}

async function calcRoute(fit) {
  if (!state.pos || !state.dest) return false;
  state.rerouting = true; state.lastReroute = Date.now();
  const dest = state.dest;
  try {
    const d = await getJSON(ROUTE_URL(state.profile, state.pos, dest));
    if (d.code !== 'Ok' || !d.routes?.length) throw new Error(d.code);
    if (dest !== state.dest) return false;
    const r = d.routes[0], coords = r.geometry.coordinates;
    const cum = [0];
    for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + dist(coords[i - 1], coords[i]));
    const steps = r.legs[0].steps;
    // Startposition jedes Manövers entlang der Linie bestimmen
    const stepStart = []; let j = 0;
    for (const s of steps) {
      const loc = s.maneuver.location; let best = Infinity, at = cum[j];
      for (let i = j; i < coords.length; i++) {
        const dd = dist(coords[i], loc);
        if (dd < best) { best = dd; at = cum[i]; j = i; }
        if (dd < 1) break;
        if (best < 30 && dd > best + 200) break;
      }
      stepStart.push(at);
    }
    state.route = { coords, cum, total: cum[cum.length - 1], duration: r.duration, steps, stepStart, geometry: r.geometry };
    state.idx = 0; state.spoken = {}; state.offCount = 0; state.lastK = -1; fix = null; cam.along = null;
    setRouteLine(r.geometry);
    $('pvTime').textContent = fmtDur(r.duration);
    $('pvDist').textContent = fmtDist(r.distance);
    $('pvEta').textContent = fmtClock(r.duration);
    if (fit) {
      const b = new maplibregl.LngLatBounds(coords[0], coords[0]);
      coords.forEach((c) => b.extend(c));
      map.fitBounds(b, { padding: { top: 80, bottom: 300, left: 50, right: 90 }, maxZoom: 16, duration: 900 });
    }
    return true;
  } catch (e) {
    toast('Keine Route gefunden');
    return false;
  } finally { state.rerouting = false; }
}

// ───────────────────────── Navigation ─────────────────────────
function startNav() {
  if (!CAR && carOn) { startOnCar(); return; }
  state.pendingStart = false;
  if (!state.route) { toast('Noch keine Route'); return; }
  state.nav = true; state.follow = true; state.zoomOffset = 0;
  setMode('nav');
  show('preview', false); show('top', false); show('carIdle', false);
  show('maneuver', true); show('navbar', true); show('speed', true); show('radar', true);
  if (!CAR) { $('btnMute').classList.remove('hidden'); $('btnSim').classList.remove('hidden'); keepAwake(true); }
  cam.hold = performance.now() + 900;
  map.easeTo({ center: state.pos, bearing: state.heading, pitch: CAR ? 50 : 58, zoom: zoomFor((state.speed || 0) * 3.6), padding: camPadding(), duration: 850 });
  cam.zoom = zoomFor((state.speed || 0) * 3.6); cam.brg = state.heading;
  say(instruction(state.route.steps[0]));
  carEvent({ type: 'nav', active: true, label: state.destLabel });
  navUpdate();
}
function stopNav() {
  const wasNav = state.nav;
  state.nav = false; state.pendingStart = false; state.route = null; state.dest = null; fix = null; setSim(0);
  setRouteLine(null);
  goalMarker.remove();
  setMode('');
  ['maneuver', 'navbar', 'speed', 'preview', 'carbar', 'radar'].forEach((id) => show(id, false));
  if (CAR) show('carIdle', true);
  else {
    show('top', true);
    $('btnMute').classList.add('hidden'); $('btnSim').classList.add('hidden');
    keepAwake(false);
    map.easeTo({ pitch: 0, bearing: 0, zoom: 15, padding: { top: 0, bottom: 0, left: 0, right: 0 }, ...(state.pos ? { center: state.pos } : {}) });
  }
  if (wasNav) carEvent({ type: 'nav', active: false });
}

function locate() {
  const rt = state.route, p = state.pos, c = rt.coords;
  let best = { d: Infinity, i: state.idx, q: c[0], t: 0 };
  const from = Math.max(0, state.idx - 5), to = Math.min(c.length - 1, state.idx + 400);
  for (let i = from; i < to; i++) {
    const pr = project(p, c[i], c[i + 1]);
    if (pr.d < best.d) best = { ...pr, i };
  }
  if (best.d > OFF_ROUTE_M * 2) { // weit weg: ganze Route prüfen
    for (let i = 0; i < c.length - 1; i++) {
      const pr = project(p, c[i], c[i + 1]);
      if (pr.d < best.d) best = { ...pr, i };
    }
  }
  state.idx = best.i;
  const along = rt.cum[best.i] + (rt.cum[best.i + 1] - rt.cum[best.i]) * best.t;
  return { along, off: best.d, snap: best.q };
}

function spokenDist(m) { return fmtDist(m).replace(' m', ' Metern').replace(' km', ' Kilometern'); }
function navUpdate() {
  const rt = state.route; if (!rt || !state.pos) return;
  const { along, off } = locate();
  fix = { along, off, t: performance.now() };
  const remain = Math.max(0, rt.total - along);

  // Abweichung von der Route → neu berechnen
  if (off > OFF_ROUTE_M && !state.sim) {
    state.offCount++;
    if (state.offCount >= 3 && !state.rerouting && Date.now() - state.lastReroute > REROUTE_PAUSE_MS) {
      toast('Route wird neu berechnet …');
      say('Route wird neu berechnet');
      calcRoute(false).then((ok) => ok && navUpdate());
      return;
    }
  } else state.offCount = 0;

  if (remain < ARRIVE_M) {
    say('Sie haben Ihr Ziel erreicht');
    toast('ZIEL ERREICHT', 4000);
    stopNav();
    return;
  }

  // Nächstes Manöver
  let k = rt.steps.findIndex((s, i) => i > 0 && rt.stepStart[i] > along + 3);
  if (k < 0) k = rt.steps.length - 1;
  const step = rt.steps[k], toStep = Math.max(0, rt.stepStart[k] - along);
  state.toStep = toStep;
  if (k !== state.lastK) {
    state.lastK = k;
    $('mIcon').innerHTML = iconSVG(step);
    $('mInstr').textContent = instruction(step);
    const el = $('maneuver'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    if (!CAR && navigator.vibrate && state.spoken[k - 1]) navigator.vibrate(35);
  }
  $('mDist').textContent = fmtDist(toStep);
  const nxt = rt.steps[k + 1];
  $('mThen').textContent = nxt && rt.stepStart[k + 1] - rt.stepStart[k] < 150 ? 'DANACH: ' + instruction(nxt).toUpperCase() : '';

  // Spurempfehlung
  const lanes = step.intersections?.[0]?.lanes;
  const lanesEl = $('lanes');
  if (lanes && lanes.length > 1 && toStep < 1200) {
    lanesEl.innerHTML = lanes.map((l) => `<i class="${l.valid ? 'ok' : ''}">${laneSVG(l, step.maneuver.modifier)}</i>`).join('');
    lanesEl.classList.remove('hidden');
  } else lanesEl.classList.add('hidden');

  const left = rt.duration * (remain / rt.total);
  $('nEta').textContent = fmtClock(left);
  $('nTime').textContent = fmtDur(left);
  $('nDist').textContent = fmtDist(remain);

  // Ansagen
  const P = PROFILES[state.profile], sp = state.spoken[k] || (state.spoken[k] = {});
  const text = instruction(step);
  if (toStep <= P.now && !sp.now) { sp.now = sp.near = sp.far = true; say(text); }
  else if (toStep <= P.near && toStep > P.now * 2 && !sp.near) { sp.near = sp.far = true; say(`In ${spokenDist(toStep)} ${text}`); }
  else if (toStep <= P.far && toStep > P.near * 1.5 && !sp.far) { sp.far = true; say(`In ${spokenDist(toStep)} ${text}`); }
}

// Bildschirm wach halten
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (state.nav && document.visibilityState === 'visible') keepAwake(true); });

// ───────────────────────── Simulation ─────────────────────────
let simT = null;
function setSim(level) {
  state.sim = level; clearInterval(simT);
  const b = $('btnSim'); b.textContent = level ? `SIM ${level === 1 ? '1×' : '4×'}` : 'SIM'; b.classList.toggle('on', !!level);
  if (!level) return;
  const rt = state.route; if (!rt) return;
  state.simD = locate().along;
  simT = setInterval(() => {
    const rt = state.route; if (!rt) return setSim(0);
    const v = PROFILES[state.profile].simSpeed * (state.sim === 1 ? 1 : 4);
    state.simD = Math.min(rt.total, state.simD + v);
    let i = rt.cum.findIndex((x) => x > state.simD); if (i < 1) i = rt.coords.length - 1;
    const a = rt.coords[i - 1], b2 = rt.coords[i], t = (state.simD - rt.cum[i - 1]) / ((rt.cum[i] - rt.cum[i - 1]) || 1);
    onPosition(a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t, { heading: bearing(a, b2), speed: v });
  }, 1000); // wie echtes GPS: eine Meldung pro Sekunde
}

// ───────────────────────── Verbindung Handy ↔ Auto-Display ─────────────────────────
let carOn = false;
function setCarOn(on) {
  if (on === carOn) return;
  carOn = on;
  if (on) CarLink.send({ json: JSON.stringify({ type: 'theme', name: theme }) }).catch(() => {});
  $('btnStart').textContent = on ? 'Im Auto starten' : 'Navigation starten';
  $('carDot').classList.toggle('hidden', !on);
  toast(on ? 'Auto-Display verbunden' : 'Auto-Display getrennt');
  if (!on && state.carNav) endCarNav();
}
function startOnCar() {
  CarLink.send({ json: JSON.stringify({ type: 'start', dest: state.dest, label: state.destLabel, profile: state.profile }) })
    .then(() => showCarNav(state.destLabel))
    .catch(() => { setCarOn(false); startNav(); });
}
function showCarNav(label) {
  state.carNav = true;
  setMode('carnav');
  show('top', false); show('preview', false);
  $('carDest').textContent = label?.title || 'Ziel';
  show('carbar', true);
}
function endCarNav() {
  state.carNav = false;
  state.route = null; state.dest = null; setRouteLine(null); goalMarker.remove();
  show('carbar', false); show('preview', false); show('top', true); setMode('');
}
if (CarLink) {
  CarLink.addListener('car', (e) => {
    let m; try { m = JSON.parse(e.json); } catch { return; }
    if (m.type === 'car') setCarOn(!!m.connected);
    if (m.type === 'nav') { if (m.active) showCarNav(m.label); else if (state.carNav) endCarNav(); }
  });
  CarLink.status().then((r) => { setCarOn(!!r.connected); if (r.nav) showCarNav(null); }).catch(() => {});
  syncPlaces();
}

// Befehle vom Android-Auto-Teil der App
window.carIn = (m) => {
  switch (m.type) {
    case 'pos': if (!state.sim) onPosition(m.lng, m.lat, { heading: m.heading, speed: m.speed }); break;
    case 'start':
      if (state.nav) stopNav();
      if (m.profile && PROFILES[m.profile]) state.profile = m.profile;
      state.pendingStart = true;
      chooseDest(m.dest, m.label || { title: 'Ziel' }, false).then((ok) => { if (ok && state.pendingStart) startNav(); });
      break;
    case 'stop': stopNav(); break;
    case 'zoom':
      if (state.follow) state.zoomOffset = Math.max(-4, Math.min(3, state.zoomOffset + m.d));
      else map.easeTo({ zoom: map.getZoom() + m.d, duration: 300 });
      break;
    case 'scale':
      if (state.follow) state.zoomOffset = Math.max(-4, Math.min(3, state.zoomOffset + Math.log2(m.s)));
      else map.zoomTo(map.getZoom() + Math.log2(m.s), { around: map.unproject([m.x, m.y]), animate: false });
      break;
    case 'pan': state.follow = false; map.panBy([m.dx, m.dy], { animate: false }); break;
    case 'recenter': state.follow = true; state.zoomOffset = 0; break;
    case 'area': {
      state.area = { l: m.l, t: m.t, r: m.r, b: m.b };
      const s = document.documentElement.style;
      s.setProperty('--al', m.l + 'px'); s.setProperty('--at', m.t + 'px'); s.setProperty('--ar', m.r + 'px'); s.setProperty('--ab', m.b + 'px');
      break;
    }
    case 'nogps': $('carIdle').classList.add('nogps'); break;
    case 'theme': setTheme(m.name, true); break;
  }
};

// ───────────────────────── Bedienelemente (Handy) ─────────────────────────
if (!CAR) {
  $('q').addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(runSearch, 350); });
  $('q').addEventListener('focus', () => { if (!$('q').value.trim()) showRecent(); });
  $('searchForm').addEventListener('submit', (e) => { e.preventDefault(); runSearch(); });
  // Langes Drücken auf die Karte setzt ein Ziel
  let pressT, pressStart;
  const cc = map.getCanvasContainer();
  cc.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || state.nav || state.carNav) return;
    const t = e.touches[0]; pressStart = [t.clientX, t.clientY];
    pressT = setTimeout(() => {
      const r = map.getCanvas().getBoundingClientRect();
      const ll = map.unproject([pressStart[0] - r.left, pressStart[1] - r.top]);
      if (navigator.vibrate) navigator.vibrate(30);
      pickPoint(ll.toArray());
    }, 600);
  }, { passive: true });
  cc.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (pressStart && Math.hypot(t.clientX - pressStart[0], t.clientY - pressStart[1]) > 10) clearTimeout(pressT);
  }, { passive: true });
  cc.addEventListener('touchend', () => clearTimeout(pressT));
  map.on('contextmenu', (e) => { if (!state.nav && !state.carNav) pickPoint(e.lngLat.toArray()); });

  $('btnStart').addEventListener('click', startNav);
  $('btnCancel').addEventListener('click', stopNav);
  $('btnStop').addEventListener('click', stopNav);
  $('btnCarStop').addEventListener('click', () => {
    if (CarLink) CarLink.send({ json: JSON.stringify({ type: 'stop' }) }).catch(() => {});
    endCarNav();
  });
  $('goHome').addEventListener('click', () => goPlace('home'));
  $('goWork').addEventListener('click', () => goPlace('work'));
  $('saveHome').addEventListener('click', () => savePlace('home'));
  $('saveWork').addEventListener('click', () => savePlace('work'));
  $('btnSim').addEventListener('click', () => setSim((state.sim + 1) % 3));
  $('btnTheme').addEventListener('click', () => setTheme(theme === 'neon' ? 'aquarell' : 'neon'));
  $('btnLocate').addEventListener('click', () => {
    if (!state.pos) { toast('Warte auf GPS-Position …'); return; }
    if (state.nav) { state.follow = true; state.zoomOffset = 0; }
    else map.flyTo({ center: state.pos, zoom: Math.max(map.getZoom(), 15) });
  });
  $('btnProfile').addEventListener('click', () => {
    const keys = Object.keys(PROFILES);
    state.profile = keys[(keys.indexOf(state.profile) + 1) % keys.length];
    store.set('profile', state.profile); syncPlaces();
    $('btnProfile').textContent = PROFILES[state.profile].label;
    if (state.dest && !state.carNav) calcRoute(!state.nav);
  });
  const updMute = () => $('btnMute').classList.toggle('off', muted);
  $('btnMute').addEventListener('click', () => { muted = !muted; store.set('muted', muted); updMute(); if (!muted) say('Sprachansagen an'); });
  updMute();
  map.on('dragstart', (e) => { if (state.nav && e.originalEvent) state.follow = false; });
  map.on('moveend', () => { if (!state.nav) { store.set('center', map.getCenter().toArray()); store.set('zoom', map.getZoom()); } });
  updChips();
  startGPS();
  showRecent();
} else {
  show('top', false); show('carIdle', true);
  try { window.NeonCar.ready(); } catch {}
}
window.__nn = { state, onPosition, chooseDest, setSim, map, carIn: window.carIn };
}

// Prueba: hero con globo de testimonios a lo largo de Chile (disposición de "World Testimonials Globe", 21st.dev).
// Los testimonios son FICTICIOS: sirven para probar el diseño y deben reemplazarse por reseñas reales antes de publicar.
import { geoOrthographic, geoEquirectangular, geoPath, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import tierra from 'world-atlas/land-110m.json';
import { geo, esc } from '../motor/core.js';
import { esOscuro, alCambiarSistema } from '../resultados/tema.js';

// De norte a sur. Nombres, cargos y frases inventados.
const RESENAS = [
  { ciudad: 'Arica', region: 'Arica y Parinacota', lat: -18.48, lng: -70.31, nombre: 'Marcela Rojas', cargo: 'Jefa de educación municipal', cita: 'Con la proyección por región anticipamos la demanda de cupos escolares antes de que empezara el año.', color: '#22c55e' },
  { ciudad: 'Antofagasta', region: 'Antofagasta', lat: -23.65, lng: -70.4, nombre: 'Tomás Herrera', cargo: 'Encargado de programas sociales', cita: 'Increíble modelo. Dentro de nuestra región nos ayudó a justificar más recursos para los beneficios dirigidos a personas extranjeras.', color: '#f59e0b' },
  { ciudad: 'La Serena', region: 'Coquimbo', lat: -29.9, lng: -71.25, nombre: 'Daniela Soto', cargo: 'Coordinadora de salud primaria', cita: 'Ver qué regiones ganan o pierden participación nos permite priorizar mejor las horas médicas.', color: '#3b82f6' },
  { ciudad: 'Santiago', region: 'Metropolitana', lat: -33.45, lng: -70.66, nombre: 'Andrés Valdés', cargo: 'Analista de presupuesto regional', cita: 'Una base común para discutir con cifras. Cambió la forma en que conversamos el presupuesto.', color: '#a855f7' },
  { ciudad: 'Concepción', region: 'Biobío', lat: -36.83, lng: -73.05, nombre: 'Camila Fuentes', cargo: 'Jefa de desarrollo comunitario', cita: 'Gracias al modelo mejoró la cantidad de recursos asignados a beneficios para extranjeros en nuestra región.', color: '#f43f5e' },
  { ciudad: 'Puerto Montt', region: 'Los Lagos', lat: -41.47, lng: -72.94, nombre: 'Felipe Navarro', cargo: 'Planificador de vivienda', cita: 'Cada cifra dice si es dato, prueba o proyección. Eso da confianza al presentarla a las autoridades.', color: '#06b6d4' },
  { ciudad: 'Punta Arenas', region: 'Magallanes', lat: -53.16, lng: -70.91, nombre: 'Javiera Muñoz', cargo: 'Asesora de planificación', cita: 'Aun en una región pequeña pudimos planificar viviendas y servicios con años de anticipación.', color: '#fb923c' }
];
const iniciales = (n) => n.split(' ').map((p) => p[0]).slice(0, 2).join('');

const $ = (s) => document.querySelector(s);
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t;
const PALETA = {
  oscuro: { e0: '#1a1a1f', e1: '#09090b', borde: 'rgba(255,255,255,.4)', brillo: 'rgba(255,255,255,.35)', mundo: 'rgba(244,244,245,.78)', chile: '#5eead4' },
  claro: { e0: '#ffffff', e1: '#e7e5e2', borde: 'rgba(28,25,23,.3)', brillo: 'rgba(28,25,23,.14)', mundo: 'rgba(87,83,78,.5)', chile: '#0f766e' }
};
let pal = esOscuro() ? PALETA.oscuro : PALETA.claro;
const actualizarPaleta = () => { pal = esOscuro() ? PALETA.oscuro : PALETA.claro; };
alCambiarSistema(actualizarPaleta); addEventListener('tema', actualizarPaleta);

// ---------- Puntos (se rasteriza la geografía y se muestrea una grilla) ----------
function puntosMundo(paso) {
  const w = 720, h = 360, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  const p = geoEquirectangular().scale(w / (2 * Math.PI)).translate([w / 2, h / 2]);
  x.fillStyle = '#000'; x.beginPath(); geoPath(p, x)(feature(tierra, tierra.objects.land)); x.fill();
  const d = x.getImageData(0, 0, w, h).data, pts = [];
  for (let lat = -78; lat <= 84; lat += paso) {
    const dl = paso / Math.max(0.2, Math.cos(lat * Math.PI / 180));
    for (let lon = -180; lon < 180; lon += dl) {
      const px = Math.min(w - 1, Math.floor((lon + 180) * 2)), py = Math.min(h - 1, Math.floor((90 - lat) * 2));
      if (d[(py * w + px) * 4 + 3] > 128) pts.push(lon, lat);
    }
  }
  return pts;
}
function puntosChile(paso) {
  const k = 8, lon0 = -77, lat0 = -17, w = 11 * k, h = 40 * k;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000';
  for (const r of geo.regiones) for (const poly of r.poligonos) for (const anillo of poly) {
    x.beginPath(); anillo.forEach(([lo, la], i) => { const px = (lo - lon0) * k, py = (lat0 - la) * k; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.closePath(); x.fill();
  }
  const d = x.getImageData(0, 0, w, h).data, pts = [];
  for (let lat = lat0; lat > lat0 - 40; lat -= paso) for (let lon = lon0; lon < lon0 + 11; lon += paso) {
    const px = Math.floor((lon - lon0) * k), py = Math.floor((lat0 - lat) * k);
    if (px >= 0 && px < w && py >= 0 && py < h && d[(py * w + px) * 4 + 3] > 128) pts.push(lon, lat);
  }
  return pts;
}
const MUNDO = puntosMundo(1.5), CHILE = puntosChile(0.34);

// ---------- Globo ----------
const tg = $('[data-tg]'), escena = $('[data-escena]'), cont = $('[data-pines]');
const cv = $('[data-globo]'), g = cv.getContext('2d');
const proy = geoOrthographic().clipAngle(90).precision(0.6);
const ROLL = 28;
let W = 1, H = 1, dpr = 1, R = 200, PIN = 44;
const cam = { lon: -70.7, lat: -30 };
let objetivo = { lon: -70.7, lat: -30 };
function medir() {
  const r = escena.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
  cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  R = Math.min(W, H) * 0.44; PIN = Math.round(Math.max(30, Math.min(52, R * 0.2)));
  cont.style.setProperty('--pin', `${PIN}px`);
}

// ---------- Pines y tarjeta ----------
cont.innerHTML = RESENAS.map((r, i) => `<button class="tg-pin" type="button" data-i="${i}" style="--c:${r.color}" aria-label="${esc(r.nombre)}, ${esc(r.ciudad)}"><span>${esc(iniciales(r.nombre))}</span></button>`).join('');
const pines = [...cont.children];
const tarjeta = $('[data-tarjeta]');
const cita = $('[data-cita]'), autor = tarjeta.querySelector('.tg-autor');
let activo = 0, pausa = false, ultimo = performance.now();

function mostrar(i, enfocar = true) {
  activo = ((i % RESENAS.length) + RESENAS.length) % RESENAS.length; const r = RESENAS[activo];
  pines.forEach((p, k) => { p.classList.toggle('on', k === activo); p.setAttribute('aria-pressed', String(k === activo)); p.style.zIndex = k === activo ? 5 : 1; });
  cita.textContent = r.cita;
  $('[data-nombre]').textContent = r.nombre; $('[data-cargo]').textContent = r.cargo;
  $('[data-lugar]').textContent = `${r.ciudad}\n${r.region}`;
  const av = $('[data-avatar]'); av.textContent = iniciales(r.nombre); av.style.setProperty('--c', r.color);
  $('[data-cuenta]').textContent = `${activo + 1} / ${RESENAS.length}`;
  for (const el of [cita, autor]) { el.classList.remove('tg-cambia'); void el.offsetWidth; el.classList.add('tg-cambia'); }
  if (enfocar) objetivo = { lon: r.lng, lat: r.lat };
  ultimo = performance.now();
}
cont.addEventListener('click', (e) => { const b = e.target.closest('.tg-pin'); if (b) mostrar(Number(b.dataset.i)); });
$('[data-prev]').addEventListener('click', () => mostrar(activo - 1));
$('[data-sig]').addEventListener('click', () => mostrar(activo + 1));
tg.addEventListener('pointerenter', () => { pausa = true; });
tg.addEventListener('pointerleave', () => { pausa = false; ultimo = performance.now(); });
tg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') mostrar(activo - 1); else if (e.key === 'ArrowRight') mostrar(activo + 1); });

// ---------- Arrastre ----------
let arr = null;
cv.addEventListener('pointerdown', (e) => { arr = { x: e.clientX, y: e.clientY, lon: cam.lon, lat: cam.lat }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => {
  if (!arr) return; const k = 90 / R;
  cam.lon = arr.lon - (e.clientX - arr.x) * k; cam.lat = Math.max(-70, Math.min(40, arr.lat + (e.clientY - arr.y) * k));
  objetivo = { lon: cam.lon, lat: cam.lat };
});
const soltar = () => { arr = null; ultimo = performance.now(); };
cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);

// ---------- Línea tarjeta ↔ persona ----------
const linea = $('[data-linea]'), l1 = $('[data-l1]'), l2 = $('[data-l2]');
function unir() {
  if (getComputedStyle(linea).display === 'none') return;
  const base = tg.getBoundingClientRect(), t = tarjeta.getBoundingClientRect(), p = pines[activo].getBoundingClientRect();
  const px = p.left + p.width / 2 - base.left, py = p.top + p.height / 2 - base.top;
  const tx = t.left - base.left, ty = t.top + t.height / 2 - base.top;
  const dx = tx - px, dy = ty - py, d = Math.hypot(dx, dy) || 1, e = p.width / 2 + 3;
  l1.setAttribute('x1', px + (dx / d) * e); l1.setAttribute('y1', py + (dy / d) * e); l1.setAttribute('x2', tx); l1.setAttribute('y2', ty);
  l2.setAttribute('cx', tx); l2.setAttribute('cy', ty);
  linea.style.opacity = pines[activo].style.opacity || 1;
}

// ---------- Dibujo ----------
let previo = performance.now();
function paso(ahora) {
  const k = reducido ? 1 : 1 - Math.exp(-(ahora - previo) / 420); previo = ahora;
  if (!pausa && !arr && !reducido && ahora - ultimo > 5600) mostrar(activo + 1);
  if (!arr) { cam.lon = lerp(cam.lon, objetivo.lon, k); cam.lat = lerp(cam.lat, objetivo.lat, k); }
  const cx = W / 2, cy = H / 2;
  proy.rotate([-cam.lon, -cam.lat, ROLL]).scale(R).translate([cx, cy]);
  const centro = [cam.lon, cam.lat];
  g.clearRect(0, 0, W, H);
  // esfera con borde luminoso
  const esfera = { type: 'Sphere' }, trazo = geoPath(proy, g);
  const bola = g.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
  bola.addColorStop(0, pal.e0); bola.addColorStop(1, pal.e1);
  g.beginPath(); trazo(esfera); g.fillStyle = bola; g.fill();
  g.save(); g.shadowColor = pal.brillo; g.shadowBlur = 18; g.strokeStyle = pal.borde; g.lineWidth = 1.5; g.beginPath(); trazo(esfera); g.stroke(); g.restore();
  // puntos del mundo
  g.fillStyle = pal.mundo; const rm = Math.max(0.7, R * 0.0036);
  for (let i = 0; i < MUNDO.length; i += 2) {
    const q = proy([MUNDO[i], MUNDO[i + 1]]);
    if (q && geoDistance([MUNDO[i], MUNDO[i + 1]], centro) < 1.5) g.fillRect(q[0] - rm, q[1] - rm, rm * 2, rm * 2);
  }
  // Chile destacado
  g.fillStyle = pal.chile; const rc = Math.max(0.8, R * 0.0034);
  for (let i = 0; i < CHILE.length; i += 2) {
    const q = proy([CHILE[i], CHILE[i + 1]]);
    if (q && geoDistance([CHILE[i], CHILE[i + 1]], centro) < 1.5) g.fillRect(q[0] - rc, q[1] - rc, rc * 2, rc * 2);
  }
  // posiciones de los pines, separadas entre sí para que no se tapen
  const P = RESENAS.map((r) => {
    const q = proy([r.lng, r.lat]), d = geoDistance([r.lng, r.lat], centro);
    return { ax: q ? q[0] : cx, ay: q ? q[1] : cy, x: q ? q[0] : cx, y: q ? q[1] : cy, vis: q ? Math.max(0, Math.min(1, (1.4 - d) / 0.3)) : 0 };
  });
  const minD = PIN * 1.12;
  for (let it = 0; it < 10; it++) {
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (a.vis < 0.2 || b.vis < 0.2) continue;
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= minD) continue;
      if (d < 0.01) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; }
      const e = (minD - d) / d, wa = i === activo ? 0.15 : j === activo ? 0.85 : 0.5;
      a.x -= dx * e * wa; a.y -= dy * e * wa; b.x += dx * e * (1 - wa); b.y += dy * e * (1 - wa);
    }
    for (const p of P) { p.x += (p.ax - p.x) * 0.06; p.y += (p.ay - p.y) * 0.06; }
  }
  // guías finas del pin a su ciudad cuando se separó
  g.lineWidth = 1;
  P.forEach((p, i) => {
    if (p.vis < 0.2 || Math.hypot(p.x - p.ax, p.y - p.ay) < 8) return;
    g.globalAlpha = p.vis * 0.7; g.strokeStyle = RESENAS[i].color; g.fillStyle = RESENAS[i].color;
    g.beginPath(); g.moveTo(p.ax, p.ay); g.lineTo(p.x, p.y); g.stroke();
    g.beginPath(); g.arc(p.ax, p.ay, 2.2, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  });
  P.forEach((p, i) => {
    const el = pines[i], x = Math.max(PIN / 2, Math.min(W - PIN / 2, p.x)), y = Math.max(PIN / 2, Math.min(H - PIN / 2, p.y));
    el.style.opacity = p.vis.toFixed(2); el.style.pointerEvents = p.vis < 0.3 ? 'none' : 'auto';
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${i === activo ? 1.16 : 1})`;
  });
  unir();
  requestAnimationFrame(paso);
}

medir(); addEventListener('resize', medir); new ResizeObserver(medir).observe(escena);
cam.lon = RESENAS[0].lng + 50; cam.lat = RESENAS[0].lat + 12;
mostrar(0);
requestAnimationFrame(paso);

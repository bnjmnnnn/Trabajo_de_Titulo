// Prueba: el globo de la portada anterior (gira, viaja a Chile) con la forma de mostrar datos de la portada de resultados
// (regiones coloreadas por valor + ranking que reacciona al cursor). Datos: CSV de modelos/ vía cargarModelos.
import './globo.css';
import { geoOrthographic, geoPath, geoGraticule10, geoArea, geoContains, geoCentroid } from 'd3-geo';
import { feature } from 'topojson-client';
import tierra from 'world-atlas/land-110m.json';
import { geo, NOMBRE, ROMANO, mezclar, esc } from '../motor/core.js';
import { cargarModelos } from '../resultados/datos.js';

const SEC = ['#e6f4f1', '#a7dccf', '#4db3a2', '#0f766e', '#0b4a45'];
const $ = (s) => document.querySelector(s);
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (x) => Math.round(x).toLocaleString('es-CL');
const lerp = (a, b, t) => a + (b - a) * t;
const acota = (x) => Math.min(1, Math.max(0, x));
const suave = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// ---------- Datos ----------
let valores; // Map(código → personas, registro 2023)
try {
  const { modelos: [conteo] } = await cargarModelos();
  valores = new Map([...conteo.anios.find((a) => a.anio === 2023).valores].map(([c, x]) => [c, x.obs]));
} catch (err) {
  const e = $('[data-error]'); e.hidden = false;
  e.textContent = `No se pudieron leer los datos: ${err.message}.`;
  throw err;
}
const maximo = Math.max(...valores.values());
const color = (c) => mezclar(SEC, 0.08 + 0.92 * Math.sqrt(valores.get(c) / maximo));

// ---------- Geografía ----------
const land = feature(tierra, tierra.objects.land);
const sanear = (anillo) => (geoArea({ type: 'Polygon', coordinates: [anillo] }) > 2 * Math.PI ? [...anillo].reverse() : anillo);
const regiones = geo.regiones.map((r) => ({
  type: 'Feature', properties: { c: r.codigo },
  geometry: { type: 'MultiPolygon', coordinates: r.poligonos.map((p) => p.map((a) => sanear([...a, a[0]]))) }
}));
// Orden norte → sur: define el orden en que se colorean
const orden = [...regiones].sort((a, b) => geoCentroid(b)[1] - geoCentroid(a)[1]).map((f) => f.properties.c);
const posNorte = new Map(orden.map((c, i) => [c, i]));
const reticula = geoGraticule10();

// ---------- Lista (ranking) ----------
const lista = $('[data-lista]');
const rank = [...valores].sort((a, b) => b[1] - a[1]);
lista.innerHTML = rank.map(([c, v], i) => `
  <li class="pg-fila" data-c="${c}" style="--d:${i * 45}ms;--w:${(100 * v / maximo).toFixed(1)}%;--c:${color(c)}">
    <span class="pg-pos">${esc(ROMANO[c])}</span>
    <span class="pg-nombre">${esc(NOMBRE[c])}</span>
    <span class="pg-pista"><span class="pg-barra"></span></span>
    <span class="pg-val">${fmt(v)}</span>
  </li>`).join('');
const filas = new Map([...lista.children].map((li) => [Number(li.dataset.c), li]));

// ---------- Globo ----------
const cv = $('[data-globo]'), g = cv.getContext('2d');
const proy = geoOrthographic().clipAngle(90).precision(0.6);
const CHILE = [-71.5, -37.5];
let W = 1, H = 1, dpr = 1;
const vista = { rot: [0, 0, 0], escala: 1 };
const base = () => Math.min(W, H) * 0.46;
function medir() {
  const r = cv.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 2); W = Math.max(1, r.width); H = Math.max(1, r.height);
  cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
// Escala final: Chile (≈0,68 rad de norte a sur) ocupa ~76 % del alto
const escalaFinal = () => (0.76 * H) / (0.68 * base());
const inicio = { lon: CHILE[0] + 250, lat: 12, escala: 0.55 };

let revelado = Object.fromEntries(orden.map((c) => [c, 0])); // 0..1 por región
let hover = null, t0 = performance.now(), fase = 'viaje';
let arrastre = null, ultimoToque = 0;
const VIAJE = 3400, COLOR_DESDE = 2300, COLOR_DUR = 1500;

function reiniciar() {
  for (const c of orden) revelado[c] = 0;
  lista.classList.remove('listo'); $('[data-leyenda]').classList.remove('on');
  t0 = performance.now(); fase = reducido ? 'quieto' : 'viaje'; arrastre = null;
  if (reducido) terminar();
}
function terminar() {
  for (const c of orden) revelado[c] = 1;
  vista.rot = [-CHILE[0], -CHILE[1], 0]; vista.escala = escalaFinal();
  lista.classList.add('listo'); $('[data-leyenda]').classList.add('on'); fase = 'quieto';
}

function dibujar(ahora) {
  const cx = W / 2, cy = H / 2;
  proy.rotate(vista.rot).scale(base() * vista.escala).translate([cx, cy]);
  const p = geoPath(proy, g), r = proy.scale();
  g.clearRect(0, 0, W, H);
  // sombra suave bajo el globo
  g.save(); g.translate(cx, cy + r * 1.04); g.scale(1, 0.09);
  const som = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.8);
  som.addColorStop(0, 'rgba(28,25,23,.16)'); som.addColorStop(1, 'rgba(28,25,23,0)');
  g.fillStyle = som; g.beginPath(); g.arc(0, 0, r * 0.8, 0, Math.PI * 2); g.fill(); g.restore();
  // océano
  const mar = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  mar.addColorStop(0, '#f4f8f7'); mar.addColorStop(1, '#dfe9e7');
  g.beginPath(); p({ type: 'Sphere' }); g.fillStyle = mar; g.fill();
  g.beginPath(); p(reticula); g.strokeStyle = 'rgba(28,25,23,.07)'; g.lineWidth = 0.7; g.stroke();
  g.beginPath(); p(land); g.fillStyle = '#e7e5e4'; g.fill(); g.strokeStyle = '#d6d3d1'; g.lineWidth = 0.8; g.stroke();
  // regiones: contorno siempre, relleno con los datos a medida que se revelan
  for (const f of regiones) {
    const c = f.properties.c, k = revelado[c];
    g.beginPath(); p(f);
    if (k > 0) { g.globalAlpha = k; g.fillStyle = color(c); g.fill(); g.globalAlpha = 1; }
    const sel = hover === c;
    g.strokeStyle = sel ? '#1c1917' : k > 0 ? 'rgba(255,255,255,.9)' : 'rgba(15,118,110,.75)';
    g.lineWidth = sel ? 2 : k > 0 ? 0.9 : 1.1; g.stroke();
  }
  if (hover != null) { // la región elegida se dibuja otra vez encima
    const f = regiones.find((x) => x.properties.c === hover);
    g.beginPath(); p(f); g.strokeStyle = '#1c1917'; g.lineWidth = 2; g.stroke();
  }
  g.beginPath(); p({ type: 'Sphere' }); g.strokeStyle = 'rgba(28,25,23,.18)'; g.lineWidth = 1; g.stroke();
}

function paso(ahora) {
  const dt = ahora - t0;
  if (fase === 'viaje') {
    const k = acota(dt / VIAJE), s = suave(k);
    vista.rot = [-lerp(inicio.lon, CHILE[0], s), -lerp(inicio.lat, CHILE[1], s), 0];
    vista.escala = lerp(inicio.escala, escalaFinal(), s);
    for (const c of orden) revelado[c] = suave(acota((dt - COLOR_DESDE - posNorte.get(c) * 55) / COLOR_DUR));
    if (dt > COLOR_DESDE + 400 && !lista.classList.contains('listo')) { lista.classList.add('listo'); $('[data-leyenda]').classList.add('on'); }
    if (dt > VIAJE + 1400) { terminar(); ultimoToque = ahora; }
  } else if (!arrastre) {
    // Reposo: vuelve despacio a Chile y respira un poco
    const meta = [-CHILE[0] + Math.sin(ahora / 2600) * 4, -CHILE[1] + Math.sin(ahora / 3400) * 1.5];
    if (ahora - ultimoToque > 1800) {
      vista.rot[0] = lerp(vista.rot[0], meta[0], 0.04); vista.rot[1] = lerp(vista.rot[1], meta[1], 0.04);
    }
    vista.escala = lerp(vista.escala, escalaFinal(), 0.08);
  }
  dibujar(ahora);
  requestAnimationFrame(paso);
}

// ---------- Interacción ----------
const tip = $('[data-tip]');
function regionEn(x, y) {
  const ll = proy.invert?.([x, y]);
  if (!ll) return null;
  for (const f of regiones) if (geoContains(f, ll)) return f.properties.c;
  return null;
}
function marcar(c) {
  if (hover === c) return;
  if (hover != null) filas.get(hover)?.classList.remove('on');
  hover = c;
  if (c != null) { const li = filas.get(c); li?.classList.add('on'); li?.scrollIntoView({ block: 'nearest' }); }
}
cv.addEventListener('pointerdown', (e) => {
  if (fase === 'viaje') return;
  const r = cv.getBoundingClientRect();
  arrastre = { x: e.clientX, y: e.clientY, rot: [...vista.rot], r }; cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (arrastre) {
    const k = 90 / proy.scale();
    vista.rot = [arrastre.rot[0] + (e.clientX - arrastre.x) * k, Math.max(-70, Math.min(70, arrastre.rot[1] - (e.clientY - arrastre.y) * k)), 0];
    ultimoToque = performance.now(); tip.hidden = true; return;
  }
  const c = fase === 'viaje' ? null : regionEn(x, y);
  marcar(c);
  if (c != null) { tip.hidden = false; tip.innerHTML = `${esc(NOMBRE[c])}<b>${fmt(valores.get(c))}</b>`; tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
  else tip.hidden = true;
});
cv.addEventListener('pointerleave', () => { marcar(null); tip.hidden = true; });
const soltar = () => { arrastre = null; ultimoToque = performance.now(); };
cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
lista.addEventListener('pointerover', (e) => { const li = e.target.closest('.pg-fila'); if (li && fase !== 'viaje') marcar(Number(li.dataset.c)); });
lista.addEventListener('pointerleave', () => marcar(null));
$('[data-repetir]').addEventListener('click', reiniciar);

medir(); addEventListener('resize', medir);
new ResizeObserver(medir).observe(cv);
if (reducido) { fase = 'quieto'; terminar(); }
requestAnimationFrame(paso);

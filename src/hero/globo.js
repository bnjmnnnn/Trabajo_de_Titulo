// Hero: globo con las 16 regiones de Chile y una tarjeta con las cifras de cada una.
// Todas las cifras salen de los CSV de modelos/ (los mismos que usa el explorador): nada se escribe a mano.
import { geoOrthographic, geoEquirectangular, geoPath, geoDistance, geoIdentity } from 'd3-geo';
import { feature } from 'topojson-client';
import tierra from 'world-atlas/land-110m.json';
import { geo, NOMBRE, esc } from '../motor/core.js';
import { oscuridad, leerRaiz } from '../resultados/tema.js';
import { cargarModelos, fmtNum, sumar } from '../resultados/datos.js';
import { crearNavidad, navidadEncendida } from './navidad.js';

const $ = (s, r = document) => r.querySelector(s);
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t;
const CADA_MS = 5600;
// Colores del globo de día (claro) y de noche (oscuro), en [r, g, b, alfa]; tinta() los mezcla con la oscuridad.
const PALETA = {
  claro: { e0: [255, 255, 255, 1], e1: [231, 229, 226, 1], borde: [28, 25, 23, .3], brillo: [28, 25, 23, .14], mundo: [87, 83, 78, .5], chile: [15, 118, 110, 1], guia: [87, 83, 78, 1] },
  oscuro: { e0: [28, 25, 23, 1], e1: [12, 10, 9, 1], borde: [255, 255, 255, .4], brillo: [255, 255, 255, .35], mundo: [245, 245, 244, .72], chile: [94, 234, 212, 1], guia: [168, 162, 158, 1] }
};
const tinta = (clave, t) => {
  const a = PALETA.claro[clave], b = PALETA.oscuro[clave];
  return `rgba(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))},${lerp(a[3], b[3], t).toFixed(3)})`;
};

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
const BUF_M = new Float32Array(MUNDO.length), BUF_C = new Float32Array(CHILE.length); // sus posiciones en pantalla
// Centro de cada región (centroide plano de sus polígonos, en grados).
const centro = geoPath(geoIdentity());
const CENTRO = Object.fromEntries(geo.regiones.map((r) => [r.codigo, centro.centroid({ type: 'MultiPolygon', coordinates: r.poligonos })]));

// ---------- Globo ----------
const tg = $('[data-tg]'), escena = $('[data-escena]'), cont = $('[data-pines]');
const cv = $('[data-globo]'), g = cv.getContext('2d');
const proy = geoOrthographic().clipAngle(90).precision(0.6);
const ROLL = 28;
// R0: radio del globo entero en la tarjeta; R: el que se dibuja, R0 por el zoom. PUNTO: diámetro del pin, en px.
let W = 1, H = 1, dpr = 1, R0 = 200, R = 200, PUNTO = 8;
const navidad = crearNavidad(escena, MUNDO, { menu: !reducido }); // modo navideño: Santa da una vuelta al planeta cada tanto (navidad.js)
const cam = { lon: -70.7, lat: -30 };
let objetivo = { lon: -70.7, lat: -30 };
function medir() {
  const r = escena.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
  cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  R0 = Math.min(W, H) * 0.44; PUNTO = Math.round(Math.max(5, Math.min(10, R0 * 0.026)));
  cont.style.setProperty('--punto', `${PUNTO}px`);
}
// Acercar y alejar: de 0,7 a 4 veces el globo entero; el dibujo llega al nuevo tamaño con la misma suavidad del giro.
let zoom = 1, zoomObj = 1;
$('[data-tg] [data-zoom]').addEventListener('click', (e) => {
  const b = e.target.closest('[data-zoom-paso]'); if (!b) return;
  zoomObj = Math.min(4, Math.max(0.7, zoomObj * (b.dataset.zoomPaso === '1' ? 1.4 : 1 / 1.4)));
});

// ---------- Regiones, pines y tarjeta ----------
let REG = [], pines = [], activo = 0, ultimo = performance.now();
let recorre = !reducido, quieto = false; // recorre: lo decide la persona; quieto: cursor o foco encima
const tarjeta = $('[data-tarjeta]'), diapo = $('[data-diapo]'), btnRecorrido = $('[data-recorrido]');
const ICONO = { pausa: '<path d="M7 4v12M13 4v12" />', play: '<path d="M6 4l10 6-10 6z" />' };

function pintarRecorrido() {
  btnRecorrido.setAttribute('aria-pressed', String(recorre));
  btnRecorrido.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${recorre ? ICONO.pausa : ICONO.play}</svg><span>${recorre ? 'Pausar recorrido' : 'Recorrer regiones'}</span>`;
  // Mientras gira solo, la tarjeta no se anuncia en cada cambio; detenida, sí.
  diapo.setAttribute('aria-live', recorre ? 'off' : 'polite');
}

function mostrar(i, enfocar = true) {
  if (!REG.length) return;
  activo = ((i % REG.length) + REG.length) % REG.length; const r = REG[activo];
  pines.forEach((p, k) => p.classList.toggle('on', k === activo));
  diapo.setAttribute('aria-label', `${activo + 1} de ${REG.length}`);
  diapo.innerHTML = r.html;
  diapo.classList.remove('tg-cambia'); void diapo.offsetWidth; diapo.classList.add('tg-cambia');
  if (enfocar) objetivo = { lon: r.lon, lat: r.lat };
  ultimo = performance.now();
}

pintarRecorrido();
cargarModelos().then(({ modelos: [conteo] }) => {
  // Año con dato registrado (el de la prueba) y último año de la proyección, leídos de los datos.
  const base = conteo.anios.find((a) => [...a.valores.values()].some((x) => x.obs != null)), fin = conteo.anios.at(-1);
  const total = sumar(base.valores, 'obs');
  const etiquetaFin = conteo.etiquetaProy.replace('Proyección', `Proyección ${fin.anio}`);
  const anios = conteo.anios.map((a) => a.anio);
  $('[data-rango]').textContent = `${Math.min(...anios)} a ${Math.max(...anios)}`;
  REG = [...base.valores].sort((p, q) => q[1].obs - p[1].obs).map(([c, x], k, todas) => {
    const [lon, lat] = CENTRO[c], v = fin.valores.get(c)?.v;
    return { c, lon, lat, html: `<p class="tg-puesto">Puesto ${k + 1} de ${todas.length}</p>
      <p class="tg-region">${esc(NOMBRE[c])}</p>
      <dl class="tg-cifras">
        <div><dt>Registro ${base.anio}</dt><dd><span class="num">${fmtNum(x.obs)}</span> personas</dd></div>
        <div><dt>Parte del total de las 16 regiones</dt><dd><span class="num">${fmtNum(x.obs / total * 100, 1)} %</span></dd></div>
        <div class="proyeccion"><dt>${esc(etiquetaFin)}</dt><dd><span class="num">${v == null ? '—' : fmtNum(v)}</span> personas</dd></div>
      </dl>` };
  });
  // Los pines son un atajo con el ratón o el dedo; las flechas de la tarjeta hacen lo mismo con teclado y lector.
  cont.innerHTML = REG.map((r, i) => `<button class="tg-pin" type="button" data-i="${i}" tabindex="-1" aria-hidden="true" title="${esc(NOMBRE[r.c])}"></button>`).join('');
  pines = [...cont.children];
  cam.lon = REG[0].lon + 50; cam.lat = REG[0].lat + 12;
  mostrar(0);
}).catch(() => { tarjeta.hidden = true; $('[data-rango]').parentElement.hidden = true; }); // el explorador ya avisa del error; el globo sigue girando

cont.addEventListener('click', (e) => { const b = e.target.closest('.tg-pin'); if (b) mostrar(Number(b.dataset.i)); });
$('[data-prev]').addEventListener('click', () => mostrar(activo - 1));
$('[data-sig]').addEventListener('click', () => mostrar(activo + 1));
btnRecorrido.addEventListener('click', () => { recorre = !recorre; pintarRecorrido(); ultimo = performance.now(); });
// Con el cursor o el foco dentro del hero, el recorrido espera.
tg.addEventListener('pointerenter', () => { quieto = true; });
tg.addEventListener('pointerleave', () => { quieto = tg.contains(document.activeElement); ultimo = performance.now(); });
tg.addEventListener('focusin', () => { quieto = true; });
tg.addEventListener('focusout', (e) => { if (!tg.contains(e.relatedTarget)) { quieto = false; ultimo = performance.now(); } });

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

// ---------- Línea tarjeta ↔ región ----------
const linea = $('[data-linea]'), l1 = $('[data-l1]'), l2 = $('[data-l2]');
function unir() {
  if (!pines.length || getComputedStyle(linea).display === 'none') return;
  const base = tg.getBoundingClientRect(), t = tarjeta.getBoundingClientRect(), p = pines[activo].getBoundingClientRect();
  const px = p.left + p.width / 2 - base.left, py = p.top + p.height / 2 - base.top;
  const tx = t.left - base.left, ty = t.top + t.height / 2 - base.top;
  const dx = tx - px, dy = ty - py, d = Math.hypot(dx, dy) || 1, e = 12;
  l1.setAttribute('x1', px + (dx / d) * e); l1.setAttribute('y1', py + (dy / d) * e); l1.setAttribute('x2', tx); l1.setAttribute('y2', ty);
  l2.setAttribute('cx', tx); l2.setAttribute('cy', ty);
  linea.style.opacity = pines[activo].style.opacity || 1;
}

// ---------- Dibujo ----------
let previo = performance.now(), detenido = false;
// Con la vista del resumen oculta, el globo no se dibuja: el bucle se detiene y vuelve cuando la vista se abre.
addEventListener('vista', () => { if (detenido && tg.offsetParent) { detenido = false; previo = performance.now(); ultimo = previo; requestAnimationFrame(paso); } });
function paso(ahora) {
  if (!tg.offsetParent) { detenido = true; return; }
  const k = reducido ? 1 : 1 - Math.exp(-(ahora - previo) / 420); previo = ahora;
  if (recorre && !quieto && !arr && ahora - ultimo > CADA_MS) mostrar(activo + 1);
  if (!arr) { cam.lon = lerp(cam.lon, objetivo.lon, k); cam.lat = lerp(cam.lat, objetivo.lat, k); }
  zoom = lerp(zoom, zoomObj, k); R = R0 * zoom;
  const cx = W / 2, cy = H / 2;
  proy.rotate([-cam.lon, -cam.lat, ROLL]).scale(R).translate([cx, cy]);
  const mira = [cam.lon, cam.lat];
  // La misma oscuridad que la página (también a mitad del arrastre del interruptor) y cuánto eclipse hay
  const p = oscuridad(), eclipse = reducido ? 0 : leerRaiz('--eclipse');
  // Modo navideño: sin «Reducir movimiento»; se apaga, se llama o se espacia desde su propio botón
  const fiesta = !reducido && navidadEncendida();
  if (fiesta) navidad.avanzar(ahora, { cx, cy, R, R0, lado: Math.min(W, H), dpr, proy, mira, p }); else navidad.apagar();
  g.clearRect(0, 0, W, H);
  const esfera = { type: 'Sphere' }, trazo = geoPath(proy, g);
  // Corona del eclipse: un anillo cálido que brilla alrededor del planeta, detrás de él, sin pasar del borde del lienzo
  // (un degradado, no shadowBlur, que es caro de dibujar en cada cuadro)
  const margen = Math.min(W, H) / 2 - R;
  if (eclipse > 0 && margen > 4) {
    const fuera = R + margen * eclipse, luz = g.createRadialGradient(cx, cy, R * 0.98, cx, cy, fuera);
    luz.addColorStop(0, `rgba(252,211,77,${eclipse.toFixed(3)})`);
    luz.addColorStop(0.1, `rgba(253,230,138,${(0.7 * eclipse).toFixed(3)})`);
    luz.addColorStop(1, 'rgba(245,158,11,0)');
    g.fillStyle = luz; g.beginPath(); g.arc(cx, cy, fuera, 0, Math.PI * 2); g.fill();
  }
  if (fiesta) navidad.dibujar(g, 'detras'); // lo que pasa por detrás: el planeta, dibujado encima, lo tapa
  // Puntos del mundo y de Chile en la cara visible: se proyectan una vez y se pintan de día, de noche o de los dos
  const visibles = (pts, buf) => {
    let n = 0;
    for (let i = 0; i < pts.length; i += 2) {
      const q = proy([pts[i], pts[i + 1]]);
      if (q && geoDistance([pts[i], pts[i + 1]], mira) < 1.5) { buf[n++] = q[0]; buf[n++] = q[1]; }
    }
    return n;
  };
  const nM = visibles(MUNDO, BUF_M), nC = visibles(CHILE, BUF_C), rM = Math.max(0.7, R * 0.0036), rC = Math.max(0.8, R * 0.0034);
  const cuadros = (buf, n, r) => { for (let i = 0; i < n; i += 2) g.fillRect(buf[i] - r, buf[i + 1] - r, r * 2, r * 2); };
  const cara = (t) => { // t: 0 de día, 1 de noche
    const bola = g.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
    bola.addColorStop(0, tinta('e0', t)); bola.addColorStop(1, tinta('e1', t));
    g.beginPath(); trazo(esfera); g.fillStyle = bola; g.fill();
    g.fillStyle = tinta('mundo', t); cuadros(BUF_M, nM, rM);
    g.fillStyle = tinta('chile', t); cuadros(BUF_C, nC, rC);
  };
  // Terminador: la noche entra por la derecha y cruza hacia la izquierda, como la sombra del ícono del interruptor.
  // Su borde es media elipse de ancho R·cos(π·p): a 0,5 parte el planeta por la mitad; en 1 lo cubre entero.
  if (p < 1) cara(0);
  if (p > 0) {
    g.save(); g.beginPath();
    if (p < 1) { const c = Math.cos(Math.PI * p); g.arc(cx, cy, R, -Math.PI / 2, Math.PI / 2); g.ellipse(cx, cy, Math.abs(c) * R, R, 0, Math.PI / 2, -Math.PI / 2, c > 0); }
    else g.arc(cx, cy, R, 0, Math.PI * 2);
    g.clip(); cara(1); g.restore();
  }
  // Borde luminoso de la esfera
  g.save(); g.shadowColor = tinta('brillo', p); g.shadowBlur = 18; g.strokeStyle = tinta('borde', p); g.lineWidth = 1.5; g.beginPath(); trazo(esfera); g.stroke(); g.restore();
  // pines en el centro de cada región, separados lo justo para que no se tapen
  const P = REG.map((r) => {
    const q = proy([r.lon, r.lat]), d = geoDistance([r.lon, r.lat], mira);
    return { ax: q ? q[0] : cx, ay: q ? q[1] : cy, x: q ? q[0] : cx, y: q ? q[1] : cy, vis: q ? Math.max(0, Math.min(1, (1.4 - d) / 0.3)) : 0 };
  });
  const sep = PUNTO + 4;
  for (let it = 0; it < 10; it++) {
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (a.vis < 0.2 || b.vis < 0.2) continue;
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= sep) continue;
      if (d < 0.01) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; }
      const e = (sep - d) / d, wa = i === activo ? 0.15 : j === activo ? 0.85 : 0.5;
      a.x -= dx * e * wa; a.y -= dy * e * wa; b.x += dx * e * (1 - wa); b.y += dy * e * (1 - wa);
    }
    for (const p of P) { p.x += (p.ax - p.x) * 0.06; p.y += (p.ay - p.y) * 0.06; }
  }
  // guía fina del pin al centro de su región cuando se separó
  g.lineWidth = 1; g.strokeStyle = g.fillStyle = tinta('guia', p);
  P.forEach((p) => {
    if (p.vis < 0.2 || Math.hypot(p.x - p.ax, p.y - p.ay) < 5) return;
    g.globalAlpha = p.vis * 0.6;
    g.beginPath(); g.moveTo(p.ax, p.ay); g.lineTo(p.x, p.y); g.stroke();
    g.beginPath(); g.arc(p.ax, p.ay, 1.6, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  });
  if (fiesta) navidad.dibujar(g, 'delante'); // luces en la tierra, nieve, regalos y el trineo por delante
  P.forEach((p, i) => {
    const el = pines[i];
    el.style.opacity = p.vis.toFixed(2); el.style.pointerEvents = p.vis < 0.3 ? 'none' : 'auto';
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    el.style.zIndex = i === activo ? 5 : 1;
  });
  unir();
  requestAnimationFrame(paso);
}

medir(); addEventListener('resize', medir); new ResizeObserver(medir).observe(escena);
requestAnimationFrame(paso);

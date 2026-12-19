// mapa2d.js — mapa plano de Chile en SVG: la misma proyección y los mismos encuadres que el 3D, sin WebGL.
// Responde a la misma interfaz que crearMapa (actualizar, vista, enfocarRegion, acercar, setSeleccion, setColores), así
// el explorador cambia de uno a otro sin saber cuál está mirando.
import { proyectar, TRAMOS } from './mapa3d.js';

const NS = 'http://www.w3.org/2000/svg';
const LARGO = 39.5; // grados de latitud que ocupa Chile continental (el mismo largo del 3D)

export function crearMapa2D({ svg, geo, alSeleccionar, alHover }) {
  const capa = document.createElementNS(NS, 'g');
  svg.append(capa);
  const regiones = new Map();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const r of geo.regiones) {
    let rx0 = Infinity, rx1 = -Infinity, ry0 = Infinity, ry1 = -Infinity;
    // y hacia abajo en SVG: se invierte la latitud proyectada.
    const d = r.poligonos.map((p) => p.map((anillo) => 'M' + anillo.map(([lon, lat]) => {
      const q = proyectar(lon, lat), x = q.x, y = -q.y;
      rx0 = Math.min(rx0, x); rx1 = Math.max(rx1, x); ry0 = Math.min(ry0, y); ry1 = Math.max(ry1, y);
      return `${x.toFixed(3)},${y.toFixed(3)}`;
    }).join('L') + 'Z').join('')).join('');
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', d); el.dataset.c = r.codigo;
    capa.append(el);
    regiones.set(r.codigo, { el, caja: [rx0, ry0, rx1, ry1] });
    x0 = Math.min(x0, rx0); x1 = Math.max(x1, rx1); y0 = Math.min(y0, ry0); y1 = Math.max(y1, ry1);
  }

  // ---- Encuadre (viewBox) con una transición corta; con «Reducir movimiento», de inmediato ----
  let caja = [x0, y0, x1 - x0, y1 - y0], meta = caja, tween = null;
  const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const poner = (c) => { caja = c; svg.setAttribute('viewBox', c.map((v) => v.toFixed(3)).join(' ')); };
  function irA(destino, ms = 500) {
    cancelAnimationFrame(tween); meta = destino;
    if (reducido() || !ms) { poner(destino); return; }
    const desde = caja, t0 = performance.now();
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / ms), s = 1 - Math.pow(1 - k, 3);
      poner(desde.map((v, i) => v + (destino[i] - v) * s));
      if (k < 1) tween = requestAnimationFrame(paso);
    };
    tween = requestAnimationFrame(paso);
  }
  const margen = (c, m) => [c[0] - m, c[1] - m, c[2] + 2 * m, c[3] + 2 * m];
  function vista(nombre, ms) {
    const [lat, f] = TRAMOS[nombre] ?? TRAMOS.general;
    if (nombre === 'general' || !TRAMOS[nombre]) { irA(margen([x0, y0, x1 - x0, y1 - y0], 0.4), ms); return; }
    const alto = LARGO * f, cy = -proyectar(-71, lat).y;
    irA([x0 - 0.4, cy - alto / 2, x1 - x0 + 0.8, alto], ms);
  }
  function enfocarRegion(cod) {
    const r = regiones.get(cod); if (!r) return;
    const [a, b, c, d] = r.caja, lado = Math.max(c - a, d - b, 3);
    irA([(a + c) / 2 - lado * 0.8, (b + d) / 2 - lado * 0.8, lado * 1.6, lado * 1.6]);
  }
  /** Acerca (f < 1) o aleja (f > 1) el encuadre desde su centro: de 2° de alto a una vez y media Chile. */
  function acercar(f) {
    const [x, y, w, h] = meta, k = Math.min(Math.max(h * f, 2), (y1 - y0) * 1.5) / h;
    irA([x + w * (1 - k) / 2, y + h * (1 - k) / 2, w * k, h * k], 300);
  }

  // ---- Color y selección ----
  let sinDato = '#e7e5e4', selCod = null;
  function actualizar(datos) {
    for (const [cod, r] of regiones) r.el.style.fill = datos.get(cod)?.color ?? sinDato;
  }
  function setSeleccion(cod) {
    if (selCod) regiones.get(selCod)?.el.classList.remove('sel');
    selCod = cod;
    const r = regiones.get(cod);
    if (r) { r.el.classList.add('sel'); capa.append(r.el); } // al frente, para que su borde no quede tapado
  }

  // ---- Puntero: el mismo contrato que el 3D (código de región y posición en pantalla) ----
  const codigo = (e) => Number(e.target.closest?.('path')?.dataset.c) || null;
  let hover = null;
  svg.addEventListener('pointermove', (e) => {
    const c = codigo(e);
    if (c !== hover) { regiones.get(hover)?.el.classList.remove('hover'); hover = c; regiones.get(c)?.el.classList.add('hover'); }
    alHover?.(c, c ? { x: e.clientX, y: e.clientY } : null);
  });
  svg.addEventListener('pointerleave', () => { regiones.get(hover)?.el.classList.remove('hover'); hover = null; alHover?.(null); });
  svg.addEventListener('click', (e) => alSeleccionar?.(codigo(e)));

  vista('general', 0);
  return {
    actualizar, vista, enfocarRegion, acercar, setSeleccion,
    setColores({ sinDato: s }) { if (s) sinDato = s; }
  };
}

// navidad.js — Modo navideño del globo del Resumen: cada tanto (cada 5 minutos, a elección) Santa da una vuelta al
// planeta en su trineo con renos y cascabeles; tira regalos y nieve, deja una estela de chispas, la tierra por donde
// pasa se enciende con luces y saluda con «¡JO JO JO!». Es decoración de temporada: no usa datos ni muestra cifras.
// El dibujo está en santa.js y el sonido en cascabeles.js; aquí, cuándo sale, la animación y el botón que lo ajusta.
import { geoDistance } from 'd3-geo';
import { CAJA, LUCES, REGALOS, convoy, regalo, copo, chispa, luz } from './santa.js';
import { sonar } from './cascabeles.js';
import { ponerIconos } from '../resultados/iconos.js';

// ---------- Interruptor y preferencias ----------
// MODO_NAVIDENO lo enciende o lo apaga del todo; encendido, se ve solo en la TEMPORADA ([mes, día], todos los años).
// Dentro de ella, la persona elige en el botón del globo si sale, cada cuánto y si suena (se guarda en el navegador).
// Con «Reducir movimiento» no aparece ni hay botón.
export const MODO_NAVIDENO = true;
export const TEMPORADA = { desde: [12, 1], hasta: [1, 31] };
/** ¿La fecha cae en la temporada? Si cruza el cambio de año (de diciembre a enero), basta con estar de un lado. */
export function enTemporada(fecha = new Date(), { desde, hasta } = TEMPORADA) {
  const md = (fecha.getMonth() + 1) * 100 + fecha.getDate(), d = desde[0] * 100 + desde[1], h = hasta[0] * 100 + hasta[1];
  return d <= h ? md >= d && md <= h : md >= d || md <= h;
}
export const INTERVALOS = [1, 2, 5, 10]; // minutos entre una pasada y la siguiente
const PRIMERA_MS = 30000;                // la primera, a los 30 s de abrir el Resumen (o de volver a encenderlo)
const CLAVE = 'navidad';
const prefs = { encendida: true, cada: 5, sonido: true };
try {
  const g = JSON.parse(localStorage.getItem(CLAVE));
  if (g) { prefs.encendida = g.encendida !== false; prefs.sonido = g.sonido !== false; if (INTERVALOS.includes(g.cada)) prefs.cada = g.cada; }
} catch { /* sin almacenamiento */ }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(prefs)); } catch { /* sin almacenamiento */ } };
const temporada = MODO_NAVIDENO && enTemporada();
export const navidadEncendida = () => temporada && prefs.encendida;
export const ponerNavidad = (si) => { prefs.encendida = Boolean(si); guardar(); };

// ---------- Órbita (cálculo puro) ----------
const VUELTA_MS = 16000;          // una vuelta completa: lo que dura cada pasada
const INCL = 22 * Math.PI / 180;  // inclinación: por delante cruza la mitad de arriba del planeta, sin tapar su centro
const GIRO = 14 * Math.PI / 180;  // giro en pantalla: aparece por la izquierda, abajo, y se va por la derecha, arriba
const ALTURA = 1.1;               // radio de la órbita, en radios del planeta
const T0 = -Math.PI / 2;          // parte y termina justo detrás del planeta, donde no se ve
/** Punto de la órbita de radio a en el ángulo t, en el marco de la vista: x a la derecha, y arriba, z hacia quien mira. */
export function enOrbita(t, a) {
  const x0 = -a * Math.cos(t), y0 = a * Math.sin(t) * Math.sin(INCL);
  return { x: x0 * Math.cos(GIRO) - y0 * Math.sin(GIRO), y: x0 * Math.sin(GIRO) + y0 * Math.cos(GIRO), z: a * Math.sin(t) * Math.cos(INCL) };
}
/** Un punto del dibujo del trineo (en unidades del dibujo) llevado a la pantalla, con el giro, el volteo y el tamaño. */
const aPantalla = (c, ux, uy) => {
  const k = c.U * c.esc, lx = ux * c.fx * k, ly = uy * k, co = Math.cos(c.ang), si = Math.sin(c.ang);
  return [c.x + lx * co - ly * si, c.y + lx * si + ly * co];
};

// ---------- Piezas pintadas ----------
const CUADROS = 12, GALOPE_MS = 840; // cuadros del dibujo (los renos dan dos trancos en ellos) y lo que duran
const VIDA_LUZ = 6500, ENTRADA = 400, SUENA = 2200; // ms: luces, aparecer o irse del trineo, cuándo suenan los cascabeles
const ESTELA = ['amarillo', 'blanco'];
// Cada pieza en su lienzo, a la densidad de la pantalla: u son los px (CSS) por unidad del dibujo
function lienzo([x0, y0, w, h], u, dpr, pintar) {
  const k = u * dpr, c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
  const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); x.lineCap = x.lineJoin = 'round';
  pintar(x, k); return c;
}
// Las de claro [0] y las de oscuro [1]
function pintarPiezas(u, dpr) {
  const modos = (fn) => [0, 1].map(fn), pieza = (caja, fn) => modos((m) => lienzo(caja, u, dpr, (c, k) => fn(c, k, m)));
  return {
    u, dpr,
    convoy: modos((m) => Array.from({ length: CUADROS }, (_, i) => lienzo(CAJA.convoy, u, dpr, (c, k) => convoy(c, k, m, i / CUADROS * 2 * Math.PI)))),
    regalo: REGALOS.map((col) => pieza(CAJA.regalo, (c, k, m) => regalo(c, k, m, col))),
    luz: LUCES.map((col) => pieza(CAJA.luz, (c, k, m) => luz(c, m, col))),
    chispa: ESTELA.map((col) => pieza(CAJA.chispa, (c, k, m) => chispa(c, k, m, col))),
    copo: pieza(CAJA.copo, copo)
  };
}
const poner = (g, lz, [x0, y0, w, h], U, x = 0, y = 0) => g.drawImage(lz, x + x0 * U, y + y0 * U, w * U, h * U);
// Las piezas de claro y de oscuro, mezcladas según la oscuridad p (como el terminador del globo)
const porModo = (p, fn) => { if (p < 0.999) fn(0, 1 - p); if (p > 0.001) fn(1, p); };
const azar = (a, b) => a + Math.random() * (b - a);

// ---------- Animación ----------
/** Crea la animación sobre el globo. escena: la caja del globo; puntos: [lon, lat, …] de la tierra, donde se encienden
 *  las luces; menu: si se pone el botón que la ajusta. */
export function crearNavidad(escena, puntos, { menu = true } = {}) {
  // Los puntos de tierra en celdas de 5°, para encontrar rápido los que quedan bajo el trineo
  const celda = (lon, lat) => Math.floor((lat + 90) / 5) * 72 + (((Math.floor((lon + 180) / 5)) % 72) + 72) % 72;
  const celdas = new Map();
  for (let i = 0; i < puntos.length; i += 2) { const k = celda(puntos[i], puntos[i + 1]); if (!celdas.has(k)) celdas.set(k, []); celdas.get(k).push(i); }
  const burbuja = Object.assign(document.createElement('p'), { className: 'tg-jojojo', textContent: '¡JO JO JO!' });
  burbuja.setAttribute('aria-hidden', 'true'); escena.append(burbuja);

  let spr = null, ult = null, trineo = null, son = null, activa = false, previo = 0, n = 0;
  let espera = PRIMERA_MS, vuela = false, reloj = 0, sono = false, nieve = 0, estela = 0, regalos = 0, chispas = 0;
  let parts = [], luces = [];
  const encendidos = new Set();
  // Un punto de tierra a menos de 6° del lugar, que no esté encendido; si hay varios, uno al azar
  function cercano([lon, lat]) {
    const lista = [];
    for (let dy = -5; dy <= 5; dy += 5) for (let dx = -5; dx <= 5; dx += 5) for (const i of celdas.get(celda(lon + dx, lat + dy)) ?? []) {
      if (!encendidos.has(i) && geoDistance([puntos[i], puntos[i + 1]], [lon, lat]) < 0.105) lista.push(i);
    }
    return lista.length ? lista[Math.floor(Math.random() * lista.length)] : null;
  }
  const callar = () => { son?.parar(); son = null; };

  /** Un cuadro: f trae el globo (centro, radios, lado del lienzo, densidad, proyección, hacia dónde mira, oscuridad). */
  function avanzar(ahora, f) {
    const dt = activa ? Math.min(250, ahora - previo) : 0, s = dt / 1000; previo = ahora; activa = true;
    // Espera su turno; sale, da una vuelta y se va. Lo que dejó (nieve, regalos, luces) termina de caer y de apagarse
    if (!vuela) { espera -= dt; if (espera <= 0) { vuela = true; reloj = 0; sono = false; } }
    else if ((reloj += dt) >= VUELTA_MS) { vuela = false; espera = prefs.cada * 60000; }
    if (!vuela && !parts.length && !luces.length) { spr = ult = trineo = null; burbuja.classList.remove('on'); return; }
    const u = 0.003 * f.R0; // tamaño del dibujo: el trineo con los renos mide un radio del planeta
    if (!spr || Math.abs(spr.u - u) > u * 0.1 || spr.dpr !== f.dpr) spr = pintarPiezas(u, f.dpr);
    const U = u * Math.min(1.25, Math.max(0.8, f.R / f.R0));
    ult = { f, U }; trineo = null;
    if (vuela) {
      // Su punto en la órbita, hacia dónde va en pantalla y su tamaño según la cercanía. En los bordes del planeta viene
      // hacia quien mira o se aleja: se ve de frente, angosto (fx, el avance de lado sobre el avance total), y así no se
      // sale del recuadro; al cruzar por delante se ve entero
      const a = Math.min(f.R * ALTURA, f.lado / 2 * 0.97), t = reloj / VUELTA_MS * 2 * Math.PI + T0;
      const q = enOrbita(t, a), q2 = enOrbita(t + 0.004, a), dx = q2.x - q.x, dy = q.y - q2.y, v = Math.hypot(dx, dy, q2.z - q.z) || 1;
      const c = trineo = {
        U, x: f.cx + q.x, y: f.cy - q.y, z: q.z, esc: 1 + 0.12 * q.z / a, fx: dx / v,
        ang: Math.max(-0.45, Math.min(0.45, dx >= 0 ? Math.atan2(dy, dx) : Math.atan2(-dy, -dx))),
        alfa: Math.min(1, reloj / ENTRADA, (VUELTA_MS - reloj) / ENTRADA)
      };
      // Los cascabeles, justo antes de que asome por el borde; se oyen del lado de la pantalla por donde va
      if (!sono && reloj >= SUENA) { sono = true; if (prefs.sonido) son = sonar(); }
      son?.lado(q.x / a * 0.7);
      const vx = dx / 0.004 * (2 * Math.PI / VUELTA_MS) * 1000, capa = q.z > 0; // px/s del trineo en pantalla
      const soltar = (tipo, ux, uy, extra) => { const [x, y] = aPantalla(c, ux, uy); parts.push({ tipo, x, y, edad: 0, capa, ...extra }); };
      for (nieve += s * 26; nieve >= 1; nieve--) soltar('copo', azar(-140, -40), 34, { vx: vx * 0.12 + azar(-15, 15) * U, vy: azar(12, 36) * U, vida: azar(2400, 3300), fase: azar(0, 6), tam: azar(0.7, 1.3) });
      for (estela += s * 18; estela >= 1; estela--) soltar('chispa', azar(-156, -120), azar(-30, 30), { vx: vx * 0.05, vy: azar(-4, 4) * U, vida: azar(700, 1200), fase: azar(0, 6), tam: azar(0.6, 1.2), col: n++ % ESTELA.length });
      // Regalos: Santa los lanza desde atrás del trineo, hacia arriba, y caen dando vueltas
      for (regalos += s / 0.55; regalos >= 1; regalos--) soltar('regalo', -126, -38, { vx: vx * 0.3 + azar(-20, 20) * U, vy: azar(-75, -50) * U, vida: 2000, giro: 0, vg: azar(-5, 5), tam: 1.5, col: n++ % REGALOS.length });
      // Luces: por delante del planeta, en la tierra que queda justo debajo del trineo
      const bajo = q.z > a * 0.2 && f.proy.invert([f.cx + q.x * f.R / a, f.cy - q.y * f.R / a]);
      for (chispas += bajo ? s * 28 : 0; chispas >= 1 && luces.length < 320; chispas--) {
        const i = cercano(bajo); if (i == null) break;
        encendidos.add(i); luces.push({ i, edad: 0, col: n++ % LUCES.length, fase: azar(0, 6) });
      }
      chispas %= 1;
      // «¡JO JO JO!» una vez por pasada, sobre Santa, mientras cruza por delante
      const habla = t > 0.32 * Math.PI && t < 0.78 * Math.PI;
      if (habla) { const [x, y] = aPantalla(c, -84, -116); burbuja.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`; }
      burbuja.classList.toggle('on', habla);
    } else burbuja.classList.remove('on');
    for (const p of parts) {
      p.edad += dt;
      if (p.tipo === 'copo') { p.vy += 14 * U * s; p.vx *= 1 - 0.8 * s; p.x += p.vx * s + Math.sin(p.edad / 330 + p.fase) * 10 * U * s; }
      else if (p.tipo === 'chispa') { p.vx *= 1 - 2 * s; p.x += p.vx * s; }
      else { p.vy += 120 * U * s; p.x += p.vx * s; p.giro += p.vg * s; }
      p.y += p.vy * s;
    }
    parts = parts.filter((p) => p.edad < p.vida);
    for (const l of luces) l.edad += dt;
    luces = luces.filter((l) => l.edad < VIDA_LUZ || !encendidos.delete(l.i));
  }

  /** Dibuja la capa de atrás (antes del planeta, que la tapa) o la de adelante (después). */
  function dibujar(g, capa) {
    if (!ult) return;
    const { f, U } = ult, c = trineo, delante = capa === 'delante';
    porModo(f.p, (m, alfa) => {
      if (delante) for (const l of luces) {
        const ll = [puntos[l.i], puntos[l.i + 1]], q = geoDistance(ll, f.mira) < 1.5 && f.proy(ll); if (!q) continue;
        // titila suave, menos de una vez por segundo y sin apagarse (nada de destellos)
        g.globalAlpha = alfa * Math.min(1, l.edad / 250, (VIDA_LUZ - l.edad) / 1500) * (0.72 + 0.28 * Math.sin(l.edad / 180 + l.fase));
        poner(g, spr.luz[l.col][m], CAJA.luz, U, q[0], q[1]);
      }
      for (const p of parts) {
        if (p.capa !== delante) continue;
        const vida = p.edad / p.vida, e = p.tam * (1 - 0.45 * vida); // se achica al caer hacia el planeta
        g.globalAlpha = alfa * Math.min(1, p.edad / 150, (p.vida - p.edad) / 600);
        if (p.tipo === 'copo') poner(g, spr.copo[m], CAJA.copo, U * e, p.x, p.y);
        else if (p.tipo === 'chispa') { g.globalAlpha *= 0.65 + 0.35 * Math.sin(p.edad / 90 + p.fase); poner(g, spr.chispa[p.col][m], CAJA.chispa, U * p.tam * (1 - vida), p.x, p.y); }
        else { g.save(); g.translate(p.x, p.y); g.rotate(p.giro); poner(g, spr.regalo[p.col][m], CAJA.regalo, U * e); g.restore(); }
      }
      if (c && (c.z > 0) === delante) {
        g.save(); g.globalAlpha = alfa * c.alfa; g.translate(c.x, c.y); g.rotate(c.ang); g.scale(c.fx * c.esc, c.esc);
        poner(g, spr.convoy[m][Math.floor(reloj / (GALOPE_MS / CUADROS)) % CUADROS], CAJA.convoy, U); g.restore();
      }
    });
    g.globalAlpha = 1;
  }

  /** Lo saca todo (modo apagado): al volver a encenderlo, sale a los 30 s. */
  function apagar() {
    if (!activa) return;
    activa = vuela = false; espera = PRIMERA_MS; spr = ult = trineo = null; parts = []; luces = []; encendidos.clear();
    burbuja.classList.remove('on'); callar();
  }

  if (menu && temporada) crearMenu(escena, {
    ahora() { if (!prefs.encendida) ponerNavidad(true); if (!vuela) espera = 0; },
    cada(m) { prefs.cada = m; guardar(); if (!vuela) espera = Math.min(espera, m * 60000); },
    sonido() { prefs.sonido = !prefs.sonido; guardar(); if (!prefs.sonido) callar(); },
    encendida() { ponerNavidad(!prefs.encendida); }
  });
  return { avanzar, dibujar, apagar };
}

// ---------- Botón y menú ----------
// Patrón de menú emergente (guía «menu»): el botón abre un popover con «commandfor»; flechas, Inicio y Fin recorren los
// ítems (con focusgroup donde existe y con el respaldo de abajo donde no); Escape cierra y devuelve el foco al botón
function crearMenu(escena, acc) {
  const caja = document.createElement('div'); caja.className = 'tg-santa';
  const cada = (m) => `Cada ${m} ${m === 1 ? 'minuto' : 'minutos'}`;
  caja.innerHTML = `<button class="chip button-xsm" type="button" id="santa-boton" aria-haspopup="menu" aria-expanded="false"
      commandfor="santa-menu" command="toggle-popover"><i data-icon="gift"></i><span></span></button>
    <div class="santa-menu" id="santa-menu" popover="auto">
      <div focusgroup="menu nomemory" aria-labelledby="santa-boton">
        <button type="button" data-accion="ahora">Llamar a Santa ahora</button>
        <hr aria-hidden="true">
        <div role="group" aria-label="Cada cuánto pasa">${INTERVALOS.map((m) => `<button type="button" role="menuitemradio" data-cada="${m}">${cada(m)}</button>`).join('')}</div>
        <hr aria-hidden="true">
        <button type="button" role="menuitemcheckbox" data-accion="sonido">Con cascabeles</button>
        <button type="button" role="menuitemcheckbox" data-accion="encendida">Mostrar a Santa</button>
      </div>
    </div>`;
  escena.append(caja); ponerIconos(caja);
  const boton = caja.querySelector('#santa-boton'), texto = boton.querySelector('span'), menu = caja.querySelector('[popover]');
  const grupo = menu.firstElementChild, items = () => [...grupo.querySelectorAll('button')], abierto = () => menu.matches(':popover-open');
  function pintar() {
    texto.textContent = prefs.encendida ? `Santa · cada ${prefs.cada} min` : 'Santa · apagado';
    for (const b of grupo.querySelectorAll('[data-cada]')) b.setAttribute('aria-checked', String(Number(b.dataset.cada) === prefs.cada));
    grupo.querySelector('[data-accion="sonido"]').setAttribute('aria-checked', String(prefs.sonido));
    grupo.querySelector('[data-accion="encendida"]').setAttribute('aria-checked', String(prefs.encendida));
  }
  pintar();

  // Respaldos: sin «commandfor», el clic abre y cierra desde aquí; sin focusgroup, roles y flechas desde aquí
  if (!('commandForElement' in HTMLButtonElement.prototype)) boton.addEventListener('click', () => (abierto() ? menu.hidePopover() : menu.showPopover()));
  if (!('focusGroup' in HTMLElement.prototype)) {
    grupo.setAttribute('role', 'menu');
    grupo.querySelectorAll('button:not([role])').forEach((b) => b.setAttribute('role', 'menuitem'));
    grupo.addEventListener('keydown', (e) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const lista = items(), i = lista.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); e.stopImmediatePropagation();
      lista[e.key === 'Home' ? 0 : e.key === 'End' ? lista.length - 1 : (i + (e.key === 'ArrowUp' ? -1 : 1) + lista.length) % lista.length].focus({ preventScroll: true });
    }, true);
  }
  // Al abrir con teclado, el foco entra al primer ítem; con el cursor se queda en el botón
  let entrar = false, espacio = false;
  boton.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') entrar = true;
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (abierto()) items()[0].focus(); else { entrar = true; boton.click(); } }
  });
  const anclaCss = CSS.supports('position-area: block-start');
  menu.addEventListener('toggle', (e) => {
    const sale = e.newState === 'open';
    boton.setAttribute('aria-expanded', String(sale));
    // Sin anclaje en CSS, el menú se pone sobre el botón desde aquí
    if (sale && !anclaCss) { const r = boton.getBoundingClientRect(); Object.assign(menu.style, { position: 'fixed', left: `${r.left}px`, top: `${Math.max(8, r.top - menu.offsetHeight - 4)}px` }); }
    if (sale && entrar) items()[0].focus();
    entrar = false;
  });
  grupo.addEventListener('pointermove', (e) => { const b = e.target.closest('button'); if (b && b !== document.activeElement) b.focus({ preventScroll: true }); });
  document.addEventListener('focusin', (e) => { if (abierto() && !caja.contains(e.target)) menu.hidePopover(); });
  // Elegir: la orden se cumple y el menú se cierra (las marcas, tras 300 ms para que se vea el cambio). Con Espacio,
  // una casilla cambia y el menú queda abierto
  grupo.addEventListener('keydown', (e) => { espacio = e.key === ' '; });
  grupo.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cada) acc.cada(Number(b.dataset.cada)); else acc[b.dataset.accion]();
    pintar();
    const casilla = b.getAttribute('role') === 'menuitemcheckbox', quedar = casilla && espacio; espacio = false;
    if (!quedar) setTimeout(() => { boton.focus(); if (abierto()) menu.hidePopover(); }, b.hasAttribute('aria-checked') ? 300 : 0);
  });
}

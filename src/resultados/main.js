// main.js — datos de la plataforma: resumen, explorador de los dos modelos y evidencia, alimentados por modelos/*.csv
import { cargarModelos, ARCHIVOS, fmtNum, sumar } from './datos.js';
import { crearMapa } from '../motor/mapa3d.js';
import { crearMapa2D } from '../motor/mapa2d.js';
import { geo, NOMBRE, CODIGOS, mezclar, esc } from '../motor/core.js';
import { oscuridad, alCambiarOscuridad } from './tema.js';
import { icono, ponerIconos } from './iconos.js';

const $ = (s, r = document) => r.querySelector(s);
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORIGEN = { registro: 'Registro', prueba: 'Prueba del modelo', proyeccion: 'Proyección (escenario)' };
const ORIGEN_CORTO = { registro: 'registro', prueba: 'prueba', proyeccion: 'proyección' };
const origen = (m, a) => (a.origen === 'proyeccion' && m.etiquetaProy) || ORIGEN[a.origen];
// Colores del mapa, el ranking y la serie por modo: en oscuro lo bajo es oscuro y lo alto brilla. Cada color va en
// par [claro, oscuro]: en el DOM y en el mapa 2D lo mezcla el CSS con --oscuro, como al resto de la página; el 3D lo
// mezcla aquí con la oscuridad de cada cuadro. Así todo sigue al interruptor mientras se arrastra.
const COLORES = {
  claro: {
    SEC: ['#e6f4f1', '#a7dccf', '#4db3a2', '#0f766e', '#0b4a45'], GANA: ['#e6f4f1', '#7cc8b8', '#0f766e'],
    PIERDE: ['#fde3d3', '#f09a6b', '#c2410c'], PROY: ['#fdf0dc', '#f3c27c', '#d97706', '#b45309', '#7c3a06'],
    sinDato: '#e7e5e4', borde: { color: '#1c1917', opacidad: 0.35 }
  },
  oscuro: {
    SEC: ['#10302c', '#17504a', '#1f7a70', '#34b3a3', '#8ff0dd'], GANA: ['#292524', '#1f7a70', '#5eead4'],
    PIERDE: ['#292524', '#b45f2c', '#fb923c'], PROY: ['#33240d', '#7a4a10', '#c27410', '#f59e0b', '#fde68a'],
    sinDato: '#2e2a27', borde: { color: '#f5f5f4', opacidad: 0.3 }
  }
};
const par = (clave, t) => [mezclar(COLORES.claro[clave], t), mezclar(COLORES.oscuro[clave], t)];
const enCss = ([claro, oscuro]) => `color-mix(in oklab, ${claro}, ${oscuro} var(--o))`;
const SIN_DATO = [COLORES.claro.sinDato, COLORES.oscuro.sinDato];
const { claro: { borde: B0 }, oscuro: { borde: B1 } } = COLORES;
const borde3d = (p) => ({ color: mezclar([B0.color, B1.color], p), opacidad: B0.opacidad + (B1.opacidad - B0.opacidad) * p });

const fmt = (m, x) => `${fmtNum(x, m.decimales, m.escala === 'divergente')} ${m.unidad}`;

// ---------- Cuenta animada ----------
function contar(el, hasta, f) {
  const desde = Number(el.dataset.v ?? NaN);
  el.dataset.v = hasta;
  if (reducido || !Number.isFinite(desde) || desde === hasta) { el.textContent = f(hasta); return; }
  const t0 = performance.now(); cancelAnimationFrame(el._r);
  const paso = (t) => {
    const k = Math.min(1, (t - t0) / 600), s = 1 - Math.pow(1 - k, 4);
    el.textContent = f(desde + (hasta - desde) * s);
    if (k < 1) el._r = requestAnimationFrame(paso);
  };
  el._r = requestAnimationFrame(paso);
}

// ---------- Arranque con datos ----------
let D;
try { D = await cargarModelos(); }
catch (err) {
  const e = $('[data-error]');
  e.hidden = false;
  e.textContent = `No se pudieron leer los resultados: ${err.message}. Revisa que la carpeta modelos esté publicada junto a esta página y recarga.`;
  throw err;
}
const [CONTEO, DISTRIB] = D.modelos;
const pct = (x, signo = false) => `${fmtNum(x, 1, signo)}&nbsp;%`;

// ---------- Problema: cuánto cambió el registro de 2022 a 2023 y qué tan disparejo fue por región ----------
{
  const [r22, p23] = [2022, 2023].map((n) => CONTEO.anios.find((a) => a.anio === n).valores);
  const t22 = sumar(r22), t23 = sumar(p23, 'obs');
  const crec = [...p23].map(([c, x]) => [NOMBRE[c], (x.obs / r22.get(c).v - 1) * 100]).sort((a, b) => b[1] - a[1]);
  const [an, ap] = crec[0], [bn, bp] = crec.at(-1), pais = (t23 / t22 - 1) * 100;
  $('[data-problema-cifras]').innerHTML = `Entre 2022 y 2023 el registro pasó de ${fmtNum(t22)} a ${fmtNum(t23)} personas
    (${pct(pais, true)}), pero el aumento no fue parejo entre regiones. La Metropolitana reúne el
    ${pct(p23.get(13).obs / t23 * 100)} del total, así que una cifra nacional dice poco de lo que necesita cada región.`;
  // Franja: una barra por región, de mayor a menor crecimiento; alto lineal desde cero y la línea del país.
  $('[data-problema-franja]').innerHTML = `<figcaption class="caption-2">Crecimiento 2022–2023 por región (línea: país, ${pct(pais, true)})</figcaption>
    <div class="franja-barras" role="img" aria-label="${esc(crec.map(([n, p]) => `${n} ${fmtNum(p, 1)} %`).join(', '))}" style="--pais:${(pais / ap).toFixed(3)}">
      ${crec.map(([, p], k) => `<span class="${k === 0 || k === crec.length - 1 ? 'extremo' : ''}" style="--h:${(p / ap).toFixed(3)}"></span>`).join('')}
    </div>
    <p class="franja-pie caption-2"><span>${an} ${pct(ap)}</span><span>${bn} ${pct(bp)}</span></p>`;
}

// ---------- Cifras clave del resumen: un dato real cada una, con el color de su origen y un atajo al explorador ----------
{
  const reg = CONTEO.anios.find((a) => a.anio === 2023).valores, fin = CONTEO.anios.at(-1), finD = DISTRIB.anios.at(-1);
  const orden = [...reg].sort((a, b) => b[1].obs - a[1].obs), [cMax, xMax] = orden[0], [cMin, xMin] = orden.at(-1);
  const [cGana, xGana] = [...finD.valores].sort((a, b) => b[1].v - a[1].v)[0];
  const minus = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  // Cada atajo abre el explorador ya con el modelo, el año y la región de la cifra.
  const atajo = (m, anio, c) => `?${new URLSearchParams({ modelo: m.id, anio, ...(c ? { region: c } : {}) })}#explorar`;
  const cifras = [
    ['proyeccion', fmtNum(fin.valores.get(13).v), `personas en la Metropolitana en ${fin.anio} · ${minus(origen(CONTEO, fin))}`, atajo(CONTEO, fin.anio, 13)],
    ['registro', `${fmtNum(xMax.obs / xMin.obs)} veces`, `más personas en ${NOMBRE[cMax]} que en ${NOMBRE[cMin]} · registro 2023`, atajo(CONTEO, 2023)],
    ['proyeccion', fmt(DISTRIB, xGana.v), `gana ${NOMBRE[cGana]} en ${finD.anio}, la que más · ${minus(origen(DISTRIB, finD))}`, atajo(DISTRIB, finD.anio, cGana)],
    ['prueba', fmtNum(CONTEO.skill[2023], 3, true), 'skill del conteo en la prueba 2023 frente a repetir el año anterior', '#evidencia']
  ];
  $('[data-cifras]').innerHTML = cifras.map(([o, valor, texto, href]) => `<li class="tarjeta">
    <span class="kpi-valor num ${o}">${valor}</span><span class="body-6 tenue">${esc(texto)}</span>
    <a class="caption-1 cifra-enlace" href="${href}" data-atajo>${href === '#evidencia' ? 'Ver la evidencia' : 'Ver en el explorador'}<i data-icon>${icono('arrow-right')}</i></a></li>`).join('');
}

// ---------- Estado del explorador (también en la dirección: ?modelo=…&anio=…&region=…&mapa=…) ----------
const est = { m: CONTEO, i: CONTEO.anios.findIndex((a) => a.origen === 'prueba'), sel: null, play: null, foco: null, tipo: '3d' };
const anioAct = () => est.m.anios[est.i];
function leerURL(q = new URLSearchParams(location.search)) {
  est.m = D.modelos.find((m) => m.id === q.get('modelo')) ?? est.m;
  const k = est.m.anios.findIndex((a) => a.anio === Number(q.get('anio')));
  est.i = k >= 0 ? k : Math.min(est.i, est.m.anios.length - 1);
  const c = Number(q.get('region'));
  est.sel = CODIGOS.includes(c) ? c : null;
  est.tipo = q.get('mapa') === '2d' ? '2d' : '3d';
}
function guardarURL() {
  const q = new URLSearchParams({ modelo: est.m.id, anio: anioAct().anio, ...(est.sel ? { region: est.sel } : {}), ...(est.tipo === '2d' ? { mapa: '2d' } : {}) });
  history.replaceState(null, '', `?${q}${location.hash}`);
}
leerURL();

// Escala fija por modelo (para comparar años): log en conteo, raíz simétrica en distribución
function escala(m) {
  const vs = m.anios.flatMap((a) => [...a.valores.values()].map((x) => x.v));
  if (m.escala === 'divergente') { const mx = Math.max(...vs.map(Math.abs)); return { t: (v) => Math.sqrt(Math.min(1, Math.abs(v) / mx)), max: mx }; }
  const mn = Math.min(...vs), mx = Math.max(...vs), a = Math.log(mn), b = Math.log(mx);
  return { t: (v) => (Math.log(Math.max(v, mn)) - a) / (b - a), min: mn, max: mx };
}
// Largo de las barras (ranking y serie del detalle): lineal desde cero, para que se lean las proporciones
// reales. El mapa y su leyenda conservan la escala de arriba, que distingue a las regiones chicas.
const largo = (vs) => { const mx = Math.max(...vs.map(Math.abs)); return (v) => (mx ? Math.abs(v) / mx : 0); };
// Un valor que se muestra como cero (0,00) no gana ni pierde: va sin signo y con barra neutra.
const esCero = (m, v) => Math.abs(v) < 0.5 / 10 ** m.decimales;
function color(m, a, v, t) {
  if (m.escala === 'divergente') return par(v < 0 ? 'PIERDE' : 'GANA', t);
  return par(a.origen === 'proyeccion' ? 'PROY' : 'SEC', 0.08 + t * 0.92);
}

// ---------- Mapas: 3D (Three.js, el de partida) y 2D (SVG, a elección); los dos con la misma interfaz ----------
const alSeleccionar = (c) => seleccionar(c && c === est.sel ? null : c);
const alHover = (c, pos) => { rotular(c, pos); enfocar(c); };
const lienzo3d = $('[data-mapa3d]'), svg2d = $('[data-mapa2d]');
const mapa2d = crearMapa2D({ svg: svg2d, geo, alSeleccionar, alHover });
const mapa3d = crearMapa({
  canvas: lienzo3d, capaEtiquetas: $('.escena .capa'), geo,
  tema: { material: 'solido', borde: borde3d(oscuridad()), orientacion: 'vertical', escalaAltura: 4.2, sinDato: mezclar(SIN_DATO, oscuridad()),
    inclinacion: { horizontal: [0.78, 0.62], vertical: [0.9, 0.44] } },
  alSeleccionar, alHover
});
mapa2d.setColores({ sinDato: enCss(SIN_DATO) });
const mapas = [mapa2d, mapa3d];
// Los datos del mapa con el color resuelto: para el SVG, la mezcla del CSS; para el 3D, la de este cuadro.
const resolver = (d, f) => new Map([...d].map(([c, x]) => [c, x && { ...x, color: f(x.color) }]));
const en3d = (d) => { const p = oscuridad(); return resolver(d, (c) => mezclar(c, p)); };
const mapa = { // lo que se le pide «al mapa» llega a los dos: así cambiar de uno a otro no pierde el estado
  actualizar: (d, o) => { mapa2d.actualizar(resolver(d, enCss)); mapa3d.actualizar(mapa3dVisto ? en3d(d) : plano(d), mapa3dVisto ? o : { ms: 0 }); },
  vista: (n, ms) => mapas.forEach((m) => m.vista(n, ms)),
  enfocarRegion: (c) => mapas.forEach((m) => m.enfocarRegion(c)),
  setSeleccion: (c) => mapas.forEach((m) => m.setSeleccion(c)),
  setColores: (x) => mapas.forEach((m) => m.setColores(x))
};
// Entrada del 3D: la primera vez que se ve, las regiones crecen desde el plano y toman su color (1,2 s, una vez).
// Con «Reducir movimiento» aparecen ya en su altura y su color.
let mapa3dVisto = reducido, datosMapa = new Map();
const plano = (d) => new Map([...d].map(([c, x]) => [c, x && { t: 0, color: mezclar(SIN_DATO, oscuridad()) }]));
function rotular(c, pos) {
  const r = $('.rotulo'); r.hidden = !c || !pos; if (!c || !pos) return;
  const x = anioAct().valores.get(c), caja = $('.escena').getBoundingClientRect();
  r.innerHTML = `<span>${esc(NOMBRE[c])}</span><span class="num">${x ? esc(fmt(est.m, x.v)) : '—'}</span>`;
  r.style.transform = `translate(${pos.x - caja.left + 12}px, ${pos.y - caja.top + 12}px)`;
}
const chips = [...document.querySelectorAll('[data-vista-mapa]')];
const marcarChip = (n) => chips.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.vistaMapa === n)));
$('.vistas').addEventListener('click', (e) => {
  const b = e.target.closest('[data-vista-mapa]'); if (!b) return;
  marcarChip(b.dataset.vistaMapa);
  mapa.vista(b.dataset.vistaMapa);
});

// Tipo de mapa: 2D o 3D
const tipoMapa = $('[data-tipo-mapa]');
const AYUDA = { '2d': 'Clic en una región para ver su detalle · los botones de zona y de acercar ajustan el mapa', '3d': 'Arrastra para girar · rueda, pellizco o botones para acercar · clic en una región' };
function pintarTipo() {
  const es3d = est.tipo === '3d';
  // Un <svg> no tiene la propiedad «hidden» de HTML: se cambia el atributo.
  lienzo3d.hidden = !es3d; svg2d.toggleAttribute('hidden', es3d);
  tipoMapa.querySelectorAll('[data-tipo]').forEach((b) => { const on = b.dataset.tipo === est.tipo; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  moverPastilla(tipoMapa, tipoMapa.querySelector('[aria-checked="true"]'));
  $('[data-mapa-ayuda]').textContent = AYUDA[est.tipo];
  $('.rotulo').hidden = true;
  // Con el explorador oculto el lienzo mide cero: el encuadre y la entrada esperan a que se abra (evento «vista»).
  if (es3d && lienzo3d.offsetParent) requestAnimationFrame(() => {
    // El lienzo estaba oculto: se encuadra con su tamaño real y, la primera vez, las regiones crecen.
    if (est.sel) mapa3d.enfocarRegion(est.sel); else mapa3d.vista(chips.find((x) => x.getAttribute('aria-pressed') === 'true')?.dataset.vistaMapa ?? 'general', 0);
    if (!mapa3dVisto) { mapa3dVisto = true; mapa3d.actualizar(en3d(datosMapa), { ms: 1200 }); }
  });
}
tipoMapa.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tipo]'); if (!b || b.dataset.tipo === est.tipo) return;
  est.tipo = b.dataset.tipo; pintarTipo(); guardarURL();
});
tipoMapa.addEventListener('keydown', (e) => teclasRadio(e, tipoMapa, '[data-tipo]'));
// Acercar y alejar el mapa que se está viendo; el encuadre deja de ser una de las zonas.
$('.escena [data-zoom]').addEventListener('click', (e) => {
  const b = e.target.closest('[data-zoom-paso]'); if (!b) return;
  (est.tipo === '3d' ? mapa3d : mapa2d).acercar(b.dataset.zoomPaso === '1' ? 0.7 : 1 / 0.7);
  marcarChip(null);
});

// ---------- Controles reactivos ----------
const segm = $('[data-modelos]');
segm.insertAdjacentHTML('beforeend', D.modelos.map((m) => `<button type="button" role="radio" data-id="${m.id}">
  <span class="button-sm">${m.nombre}</span><span class="caption-5">${m.algoritmo} · ${m.unidad}</span></button>`).join(''));
// Pastilla que se desliza bajo la opción elegida de un grupo segmentado (modelo, tipo de mapa, año).
function moverPastilla(cont, activo) {
  const pastilla = cont.querySelector(':scope > [class$="-pastilla"]');
  if (!activo || !pastilla) return;
  pastilla.style.width = `${activo.offsetWidth}px`;
  pastilla.style.transform = `translateX(${activo.offsetLeft}px)`;
}

// Filtro por región (las 16, de norte a sur): elegir aquí es lo mismo que hacer clic en el mapa o el ranking.
const filtro = $('[data-region]');
filtro.insertAdjacentHTML('beforeend', CODIGOS.map((c) => `<option value="${c}">${esc(NOMBRE[c])}</option>`).join(''));
filtro.addEventListener('change', () => seleccionar(Number(filtro.value) || null));
segm.addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'); if (!b || b.dataset.id === est.m.id) return;
  parar();
  const previo = anioAct().anio;
  est.m = D.modelos.find((m) => m.id === b.dataset.id);
  const j = est.m.anios.findIndex((a) => a.anio === previo);
  est.i = j >= 0 ? j : est.m.anios.findIndex((a) => a.origen === 'prueba');
  render(true);
});
segm.addEventListener('keydown', (e) => teclasRadio(e, segm, '[data-id]'));

const anios = $('[data-anios]');
anios.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) { parar(); est.i = Number(b.dataset.k); render(); } });
anios.addEventListener('keydown', (e) => teclasRadio(e, anios, '[data-k]'));
document.querySelectorAll('[data-paso]').forEach((b) => b.addEventListener('click', () => { parar(); mover(Number(b.dataset.paso)); }));
function mover(dx) { const n = est.i + dx; if (n >= 0 && n < est.m.anios.length) { est.i = n; render(); } }
function teclasRadio(e, cont, sel) {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  const bs = [...cont.querySelectorAll(sel)], k = bs.indexOf(cont.querySelector('[aria-checked="true"]'));
  const n = bs[Math.max(0, Math.min(bs.length - 1, k + (e.key === 'ArrowRight' ? 1 : -1)))];
  n.click(); n.focus();
}
const playBtn = $('[data-play]');
playBtn.addEventListener('click', () => {
  if (est.play) { parar(); return; }
  if (est.i === est.m.anios.length - 1) est.i = 0;
  est.play = setInterval(() => { if (est.i >= est.m.anios.length - 1) parar(); else mover(1); }, 1500);
  pintarPlay(); render();
});
function parar() { if (est.play) { clearInterval(est.play); est.play = null; pintarPlay(); } }
function pintarPlay() {
  playBtn.setAttribute('aria-pressed', String(!!est.play));
  playBtn.innerHTML = `<i data-icon="${est.play ? 'pause' : 'play'}"></i><span>${est.play ? 'Pausar' : 'Recorrer años'}</span>`;
  ponerIconos(playBtn);
}

// ---------- Ranking (filas que se reordenan con transform) ----------
const lista = $('[data-ranking]');
lista.innerHTML = CODIGOS.map((c) => `<li data-c="${c}"><button type="button" class="fila" data-c="${c}">
  <span class="fila-pos caption-4 num"></span><span class="fila-nom body-5">${esc(NOMBRE[c])}</span>
  <span class="fila-pista" aria-hidden="true"><span class="fila-barra"></span></span><span class="fila-val body-5 num"></span>
  <span class="fila-pct caption-2 num tenue"></span></button></li>`).join('');
const filas = new Map([...lista.querySelectorAll('li')].map((li) => [Number(li.dataset.c), li]));
lista.addEventListener('click', (e) => { const b = e.target.closest('.fila'); if (b) { const c = Number(b.dataset.c); seleccionar(est.sel === c ? null : c); } });
lista.addEventListener('pointerover', (e) => { const b = e.target.closest('.fila'); enfocar(b ? Number(b.dataset.c) : null); });
lista.addEventListener('pointerleave', () => enfocar(null));

function enfocar(c) {
  if (c === est.foco) return; est.foco = c;
  filas.forEach((li, k) => li.firstElementChild.classList.toggle('foco', k === c));
}
function seleccionar(c) {
  est.sel = c;
  filas.forEach((li, k) => { li.firstElementChild.classList.toggle('sel', k === c); li.firstElementChild.setAttribute('aria-pressed', String(k === c)); });
  mapa.setSeleccion(c);
  if (c) mapa.enfocarRegion(c); else mapa.vista('general');
  marcarChip(c ? null : 'general');
  filtro.value = c ?? '';
  detalle(); guardarURL();
}

// ---------- KPIs ----------
function kpis() {
  const m = est.m, a = anioAct(), xs = [...a.valores].map(([c, x]) => ({ c, ...x }));
  let items;
  if (m.escala === 'divergente') {
    const o = [...xs].sort((p, q) => q.v - p.v), sk = m.skill[a.anio];
    // En la proyección no hay skill (no hay dato con qué comparar): se muestra la cuota de la RM y cuánto cambia desde 2023.
    const rmAcum = m.anios.filter((y) => y.origen === 'proyeccion' && y.anio <= a.anio).reduce((s, y) => s + (y.valores.get(13)?.v ?? 0), 0);
    items = [
      { l: 'Región que más gana', v: o[0].v, f: (x) => fmt(m, x), sub: NOMBRE[o[0].c] },
      { l: 'Región que más pierde', v: o.at(-1).v, f: (x) => fmt(m, x), sub: NOMBRE[o.at(-1).c] },
      a.origen === 'proyeccion'
        ? { l: 'Cuota de la Región Metropolitana', v: a.valores.get(13).cuota, f: (x) => `${fmtNum(x, 2)} %`, sub: `${fmt(m, rmAcum)} desde 2023, con condiciones promedio` }
        : { l: `Skill en la prueba ${a.anio}`, v: sk ?? 0, f: (x) => fmtNum(x, 3, true), sub: 'frente a repetir el año anterior' }
    ];
  } else {
    const tot = xs.reduce((s, x) => s + x.v, 0), rm = xs.find((x) => x.c === 13).v;
    const base = m.anios.find((x) => x.anio === 2023), obs23 = sumar(base.valores, 'obs');
    const tercero = a.origen === 'prueba'
      ? { l: 'Error del total frente al dato', v: (tot - obs23) / obs23 * 100, f: (x) => `${fmtNum(x, 1, true)} %`, sub: `dato registrado ${fmtNum(obs23)} personas`, neutro: true }
      : a.origen === 'proyeccion'
        ? { l: 'Crecimiento desde 2023', v: (tot / obs23 - 1) * 100, f: (x) => `${fmtNum(x, 1, true)} %`, sub: 'condiciones promedio de 2021 a 2023' }
        : { l: 'Skill del modelo en 2023', v: m.skill[2023], f: (x) => fmtNum(x, 3, true), sub: 'frente a repetir el año anterior' };
    items = [
      { l: `Total nacional ${a.anio}`, v: tot, f: (x) => fmtNum(x), sub: 'personas inmigrantes' },
      // Las cuotas proyectadas salen solo del modelo de distribución: aquí la proyección se da en personas.
      a.origen === 'proyeccion'
        ? { l: 'Región Metropolitana', v: rm, f: (x) => fmtNum(x), sub: 'personas inmigrantes' }
        : { l: 'Parte de la Región Metropolitana', v: rm / tot * 100, f: (x) => `${fmtNum(x, 1)} %`, sub: 'del total de las 16 regiones' },
      tercero
    ];
  }
  const cont = $('[data-kpis]');
  if (!cont.querySelector('.kpi-valor')) cont.innerHTML = items.map(() => `<div class="kpi tarjeta"><p class="caption-4 tenue"></p><p class="kpi-valor num"></p><p class="caption-5 tenue"></p></div>`).join('');
  [...cont.children].forEach((k, j) => {
    const it = items[j];
    k.children[0].textContent = it.l; k.children[2].textContent = it.sub;
    // Un error no es un acierto del modelo: va en color neutro, no en el verde de la prueba.
    k.children[1].className = `kpi-valor num ${it.neutro ? '' : m.escala === 'divergente' && it.v < 0 ? 'neg' : a.origen}`;
    if (k.dataset.m !== m.id + j) { k.dataset.m = m.id + j; delete k.children[1].dataset.v; }
    contar(k.children[1], it.v, it.f);
  });
}

// ---------- Aviso: los dos modelos se leen por separado ----------
function avisoModelos() {
  const { anio, origen: o } = anioAct();
  let texto = 'Conteo estima personas y Distribución estima cuotas. Son dos modelos separados y, desde 2024, no forman un pronóstico único.';
  if (o === 'proyeccion') {
    const deAnio = (m) => m.anios.find((a) => a.anio === anio).valores;
    const n = deAnio(CONTEO), implicita = n.get(13).v / sumar(n) * 100;
    texto = `Conteo y Distribución son dos modelos separados y no forman un pronóstico único. En ${anio}, la Región Metropolitana tendría el ${fmtNum(deAnio(DISTRIB).get(13).cuota, 2)} % del total según Distribución, mientras que las cantidades de Conteo implican ${fmtNum(implicita, 2)} %.`;
  }
  $('[data-aviso-modelos]').textContent = texto;
}

// ---------- Detalle de región ----------
function detalle() {
  const box = $('[data-detalle]'), c = est.sel;
  box.hidden = !c; $('[data-detalle-pista]').hidden = !!c; if (!c) return;
  const m = est.m, a = anioAct(), x = a.valores.get(c), e = escala(m);
  const orden = [...a.valores].sort((p, q) => q[1].v - p[1].v).findIndex(([k]) => k === c) + 1;
  // Serie de la región: barras lineales respecto de su propio máximo, para ver cómo cambia año a año.
  const serie = m.anios.map((y) => y.valores.get(c)?.v), lin = largo(serie.filter((v) => v != null));
  const datos = [`<div><span class="caption-4 tenue">Puesto</span><span class="body-4 num">${orden} de 16</span></div>`];
  if (x?.obs != null) datos.push(`<div><span class="caption-4 tenue">Dato registrado</span><span class="body-4 num">${esc(fmt(m, x.obs))}</span></div>`,
    `<div><span class="caption-4 tenue">Error del modelo</span><span class="body-4 num">${esc(fmt(m, x.v - x.obs))}</span></div>`);
  box.innerHTML = `<div class="detalle-cabeza"><div><p class="caption-4 tenue">${a.anio} · ${m.nombre}</p><h3 class="heading-5">${esc(NOMBRE[c])}</h3></div>
      <button class="boton-icono" type="button" data-cerrar aria-label="Cerrar detalle"><i data-icon="x"></i></button></div>
    <div><p class="detalle-valor num">${x ? esc(fmt(m, x.v)) : 'Sin dato'}</p><span class="etiqueta caption-4 ${a.origen}">${origen(m, a)}</span></div>
    <div class="detalle-datos">${datos.join('')}</div>
    <ol class="serie" aria-label="Valor por año">${serie.map((v, k) => {
      const y = m.anios[k], cero = v == null || esCero(m, v);
      const c2 = cero ? 'var(--tenue)' : enCss(color(m, y, v, e.t(v)));
      return `<li class="${k === est.i ? 'ahora' : ''} ${v < 0 && !cero ? 'neg' : ''}"><button type="button" data-k="${k}" aria-label="${y.anio}: ${v == null ? 'sin dato' : esc(fmt(m, v))}">
        <i style="--h:${Math.max(0.04, v == null ? 0 : lin(v)).toFixed(3)};--c:${c2}"></i></button><span class="caption-5 num">${y.anio}</span></li>`;
    }).join('')}</ol>`;
  ponerIconos(box);
}
$('[data-detalle]').addEventListener('click', (e) => {
  if (e.target.closest('[data-cerrar]')) { const c = est.sel; seleccionar(null); filas.get(c)?.firstElementChild.focus(); return; }
  const b = e.target.closest('[data-k]'); if (b) { parar(); est.i = Number(b.dataset.k); render(); }
});

// ---------- Render ----------
function render(cambioModelo = false, msMapa = 700) {
  const m = est.m, a = anioAct(), e = escala(m);
  // Modelo
  segm.querySelectorAll('[data-id]').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.id === m.id)); b.tabIndex = b.dataset.id === m.id ? 0 : -1; });
  moverPastilla(segm, segm.querySelector('[aria-checked="true"]'));
  // Años
  if (cambioModelo || !anios.querySelector('[data-k]')) {
    anios.querySelectorAll('[data-k]').forEach((b) => b.remove());
    // Cada botón muestra solo el año; su nombre accesible dice también el origen.
    anios.insertAdjacentHTML('beforeend', m.anios.map((y, k) => `<button type="button" role="radio" class="${y.origen} button-sm num" data-k="${k}"
      aria-label="${y.anio}, ${ORIGEN_CORTO[y.origen]}">${y.anio}</button>`).join(''));
    // Debajo, un tramo por cada grupo seguido de años con el mismo origen, alineado con sus botones.
    const tramos = [];
    m.anios.forEach((y) => { const t = tramos.at(-1); if (t?.origen === y.origen) { t.n++; t.hasta = y.anio; } else tramos.push({ origen: y.origen, n: 1, desde: y.anio, hasta: y.anio }); });
    const nombre = (t) => `${ORIGEN_CORTO[t.origen]}${t.n > 1 ? ` ${t.desde}–${t.hasta}` : ''}`;
    anios.parentElement.style.setProperty('--n', m.anios.length);
    $('[data-marcas]').innerHTML = tramos.map((t) => `<span class="${t.origen}" style="grid-column: span ${t.n}"><span>${nombre(t)}</span></span>`).join('')
      + `<p class="anios-leyenda">${tramos.map((t) => `<span class="${t.origen}">${nombre(t)}</span>`).join('')}</p>`;
  }
  anios.querySelectorAll('[data-k]').forEach((b) => { const on = Number(b.dataset.k) === est.i; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  const activo = anios.querySelector('[aria-checked="true"]');
  moverPastilla(anios, activo);
  document.querySelector('[data-paso="-1"]').disabled = est.i === 0;
  document.querySelector('[data-paso="1"]').disabled = est.i === m.anios.length - 1;
  $('[data-pregunta]').innerHTML = `<i data-icon>${icono('info')}</i><span>${m.pregunta} <span class="tenue">${a.anio}: ${origen(m, a).toLowerCase()}.</span></span>`;

  // Mapa
  datosMapa = new Map();
  for (const c of CODIGOS) { const x = a.valores.get(c); datosMapa.set(c, x ? { t: Math.max(0.03, e.t(x.v)), color: color(m, a, x.v, e.t(x.v)) } : null); }
  mapa.actualizar(datosMapa, { ms: msMapa });

  // Leyenda
  const rampa = (k) => (m.escala === 'divergente' ? [...COLORES[k].PIERDE].reverse().concat(COLORES[k].GANA.slice(1)) : COLORES[k][a.origen === 'proyeccion' ? 'PROY' : 'SEC']);
  const oscura = rampa('oscuro'), pasos = rampa('claro').map((c, k) => enCss([c, oscura[k]]));
  $('[data-leyenda]').innerHTML = `<div class="leyenda-barra" style="background:linear-gradient(90deg,${pasos.join(',')})"></div>
    <div class="leyenda-ext caption-5 num">${m.escala === 'divergente'
      ? `<span>pierde ${esc(fmt(m, -e.max))}</span><span>0</span><span>gana ${esc(fmt(m, e.max))}</span>`
      : `<span>${fmtNum(e.min)}</span><span>escala logarítmica</span><span>${fmtNum(e.max)} personas</span>`}</div>`;

  // Ranking
  lista.classList.toggle('div', m.escala === 'divergente');
  const orden = [...a.valores].sort((p, q) => q[1].v - p[1].v);
  const lin = largo(orden.map(([, x]) => x.v));
  // En el conteo, cada fila dice también qué parte del total nacional del año es, salvo en la proyección.
  const total = m.escala === 'divergente' || a.origen === 'proyeccion' ? 0 : orden.reduce((s, [, x]) => s + x.v, 0);
  const alto = innerWidth <= 720 ? 56 : 40;
  orden.forEach(([c, x], k) => {
    const li = filas.get(c), b = li.firstElementChild, cero = esCero(m, x.v);
    li.style.transform = `translateY(${k * alto}px)`;
    b.querySelector('.fila-pos').textContent = k + 1;
    const barra = b.querySelector('.fila-barra');
    barra.classList.toggle('neg', x.v < 0 && !cero);
    barra.style.setProperty('--x', Math.max(0.02, lin(x.v)).toFixed(3));
    barra.style.setProperty('--c', cero ? 'var(--tenue)' : enCss(color(m, a, x.v, Math.max(0.35, e.t(x.v)))));
    const val = b.querySelector('.fila-val');
    if (cambioModelo) delete val.dataset.v;
    contar(val, x.v, (y) => fmtNum(y, m.decimales, m.escala === 'divergente'));
    const pct = total ? `${fmtNum(x.v / total * 100, 1)} %` : '';
    b.querySelector('.fila-pct').textContent = pct;
    b.setAttribute('aria-label', `${k + 1}. ${NOMBRE[c]}: ${fmt(m, x.v)}${pct ? `, ${pct} del total` : ''}`);
  });
  $('[data-ranking-nota]').textContent = `${m.unidad === 'pp' ? 'Puntos porcentuales' : total ? 'Personas y parte del total' : 'Personas'} · ${a.anio}`;
  kpis(); avisoModelos(); detalle(); guardarURL();
}

addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, [role="radiogroup"]')) return;
  if (e.key === 'Escape' && est.sel && !$('#menu[aria-modal]')) seleccionar(null);
});
let rz; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { render(); if (!est.sel) mapa.vista('general', 0); }); });

// ---------- Evidencia: skill por algoritmo, directo de las métricas ----------
{
  const NOM = { regresion_lineal: 'Regresión lineal', lineal: 'Regresión lineal', random_forest: 'Random Forest', gradient_boosting: 'Gradient Boosting', gradient_boosting_6: 'Gradient Boosting · 6 var.', gradient_boosting_5: 'Gradient Boosting · 5 var.', knn_5: 'KNN (k = 5)' };
  // Eje común a las dos tarjetas (de −0,25 a 1): el cero queda en el mismo lugar y las barras se comparan
  // entre sí. Un skill menor que −0,25 se dibuja cortado en el borde izquierdo, con su valor al lado.
  const EJE_MIN = -0.25, CERO = (-EJE_MIN / (1 - EJE_MIN)) * 100;
  // Piezas compartidas por las tres tarjetas: una fila de barra (nombre, barra desde el cero, valor) y la tarjeta.
  const fila = (nombre, x, clases, valor, elegido = false) => `<li class="${elegido ? 'elegido' : ''}"><span class="body-6">${nombre}</span>
    <span class="pista"><span class="b ${clases}" style="--x:${x.toFixed(3)}"></span></span><span class="body-5 num">${valor}</span></li>`;
  const tarjeta = ({ titulo, sub, cero, filas, lectura, pie, clase = '' }) => `<div class="tarjeta ${clase}"><div><h3 class="heading-6">${titulo}</h3>
    <p class="caption-2 tenue">${sub}</p></div><ul class="barras" style="--cero:${cero.toFixed(1)}%">${filas.join('')}</ul>
    <p class="body-3 evidencia-lectura">${lectura}</p><p class="caption-5 tenue">${pie}</p></div>`;
  const bloque = (titulo, sub, filasM, elegido, lectura) => tarjeta({
    titulo, sub, cero: CERO, lectura,
    filas: [...filasM].sort((a, b) => b.skill - a.skill).map((f) => {
      const neg = f.skill < 0, corte = f.skill < EJE_MIN, x = Math.min(1, neg ? f.skill / EJE_MIN : f.skill);
      return fila(NOM[f.modelo] ?? f.modelo, x, `${neg ? 'neg' : ''} ${corte ? 'corte' : ''}`, fmtNum(f.skill, 3, true), f.modelo === elegido);
    }),
    pie: `La línea vertical es cero: repetir el año anterior.${filasM.some((f) => f.skill < EJE_MIN) ? ' La barra cortada sigue más allá del borde.' : ''}`
  });
  // Lectura de cada tarjeta, con las cifras de las métricas: el error en personas del conteo y los dos años de
  // prueba del modelo final de distribución.
  const cc = [...D.comparacion.conteo].sort((a, b) => a.rmse - b.rmse);
  const ganan = cc.filter((f) => f.skill > 0).length;
  const empate = cc.length > 1 && fmtNum(cc[0].skill, 3) === fmtNum(cc[1].skill, 3);
  const errores = cc.map((f, k) => `${fmtNum(f.rmse)}${k ? '' : ' personas'} con ${NOM[f.modelo] ?? f.modelo}`);
  const lecturaConteo = `${ganan === cc.length ? 'Todos le ganan' : `${ganan} de ${cc.length} le ganan`} a repetir el año
    anterior. Error típico por región en 2023 (RMSE): ${errores.slice(0, -1).join(', ')} y ${errores.at(-1)}.
    ${empate ? `${NOM[cc[0].modelo]} y ${NOM[cc[1].modelo]} empatan en skill.` : ''}`;
  const pruebasGb = Object.entries(DISTRIB.skill).map(([a, s]) => `${fmtNum(s, 3, true)} en ${a}`);
  const lecturaDistrib = `${Object.values(DISTRIB.skill).every((s) => s > 0) ? 'El modelo final le gana a repetir el año anterior en cada año de prueba' : 'Skill del modelo final en cada año de prueba'}: ${pruebasGb.slice(0, -1).join(', ')} y ${pruebasGb.at(-1)}.`;
  // ¿Dónde se equivoca el conteo? Diferencia de la prueba 2023 con el registro de cada región, en % del registro.
  const err = [...CONTEO.anios.find((a) => a.anio === 2023).valores].map(([c, x]) => ({ c, e: (x.v / x.obs - 1) * 100 })).sort((a, b) => a.e - b.e);
  const lo = Math.min(0, err[0].e), hi = Math.max(0, err.at(-1).e), bajo = err.filter((f) => f.e < 0).length;
  const lecturaError = `El modelo predijo menos personas que las registradas en ${bajo === err.length ? `las ${err.length}` : `${bajo} de ${err.length}`}
    regiones. La mayor diferencia es ${NOMBRE[err[0].c]} (${pct(err[0].e, true)}); en la Metropolitana, ${pct(err.find((f) => f.c === 13).e, true)}.`;
  $('[data-evidencia]').innerHTML =
    bloque('Conteo de personas', 'Prueba 2023 · el elegido en verde', D.comparacion.conteo, 'random_forest', lecturaConteo) +
    bloque('Distribución entre regiones', 'Panel original · prueba 2023 · modelo de cinco variables', D.comparacion.distribucion, 'gradient_boosting_5', lecturaDistrib) +
    tarjeta({
      titulo: '¿Dónde se equivoca el conteo?', sub: `Prueba 2023 · ${CONTEO.algoritmo} frente al registro de cada región`,
      cero: (-lo / ((hi - lo) || 1)) * 100, lectura: lecturaError, clase: 'evidencia-error',
      filas: err.map(({ c, e }) => fila(esc(NOMBRE[c]), e < 0 ? e / lo : hi ? e / hi : 0, e < 0 ? 'neg' : '', pct(e, true))),
      pie: 'La línea vertical es cero: la predicción igual al registro. Cada barra es la diferencia en % del registro.'
    });
}

// ---------- Descargas ----------
const NOMBRES = { conteoPrueba: 'Conteo · prueba 2023', conteoProy: 'Conteo · proyección 2024 a 2028', conteoMet: 'Conteo · métricas', gbPred: 'Distribución · predicciones', gbMet: 'Distribución · comparación de algoritmos', gb5: 'Distribución · métricas del modelo seleccionado', gbProy: 'Distribución · proyección 2024 a 2028' };
$('[data-descargas]').innerHTML = Object.entries(ARCHIVOS).map(([k, r]) => `<li><a class="caption-1" href="./${r}" download><i data-icon>${icono('download-simple')}</i>${NOMBRES[k]}</a></li>`).join('');

render(true);
pintarTipo();
if (est.sel) seleccionar(est.sel); else mapa.vista('general', 0);

// Al abrir el explorador, las pastillas y el mapa se miden de nuevo: mientras la vista estaba oculta medían cero.
addEventListener('vista', (e) => { if (e.detail === 'explorar') { render(); pintarTipo(); } });
// Atajos con modelo, año y región (cifras clave): se aplican sin recargar la página y se abre el explorador.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-atajo]'); if (!a || !a.search) return;
  e.preventDefault();
  parar(); leerURL(new URLSearchParams(a.search));
  render(true); pintarTipo(); seleccionar(est.sel);
  location.hash = a.hash;
});

// Cambio de modo (interruptor, arrastre o sistema): el DOM y el mapa 2D lo siguen con el CSS; el 3D se repinta en
// cada cuadro en que cambia la oscuridad, en su lugar. Oculto, espera: al abrir el explorador, render() lo pone al día.
alCambiarOscuridad((p) => {
  mapa3d.setColores({ borde: borde3d(p), sinDato: mezclar(SIN_DATO, p) });
  if (lienzo3d.offsetParent) mapa3d.actualizar(mapa3dVisto ? en3d(datosMapa) : plano(datosMapa), { ms: 0 });
});

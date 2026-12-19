// santa.js — Dibujo de neón del modo navideño: Santa sentado en su trineo, dos renos al galope, regalos, copos, chispas
// y luces. Cada pieza es un trazado (texto «d» de SVG, el mismo de un <path>) que se pinta como tubo de neón: un halo
// ancho y difuso y, encima, el núcleo fino. Unidades del dibujo: x hacia adelante (hacia los renos), y hacia abajo.
// Solo dibuja en el contexto que recibe: no toca la página ni sabe de la animación (eso está en navidad.js).

// [núcleo, halo (r,g,b), opacidad del halo] de cada color, en claro (sobre el planeta blanco) y en oscuro. En claro el
// núcleo es oscuro, que el neón claro no se vería sobre el planeta; el blanco pasa a plata
export const NEON = {
  rojo: [['#dc2626', '239,68,68', 0.45], ['#fef2f2', '248,113,113', 0.85]],
  blanco: [['#78716c', '168,162,158', 0.4], ['#ffffff', '226,232,240', 0.75]],
  amarillo: [['#ca8a04', '234,179,8', 0.45], ['#fefce8', '250,204,21', 0.85]],
  naranja: [['#c2410c', '249,115,22', 0.45], ['#fff7ed', '251,146,60', 0.85]],
  verde: [['#16a34a', '34,197,94', 0.45], ['#f0fdf4', '74,222,128', 0.85]],
  hielo: [['#0284c7', '56,189,248', 0.5], ['#ffffff', '125,211,252', 0.85]]
};
// Colores de los regalos: [caja, cinta]
export const REGALOS = [['rojo', 'blanco'], ['verde', 'rojo'], ['blanco', 'rojo'], ['amarillo', 'verde']];
export const LUCES = ['rojo', 'amarillo', 'verde'];
// Caja de cada pieza en unidades del dibujo: [x, y, ancho, alto], con margen para el halo
export const CAJA = { convoy: [-158, -112, 336, 160], regalo: [-12, -15, 24, 26], copo: [-8, -8, 16, 16], chispa: [-8, -8, 16, 16], luz: [-9, -9, 18, 18] };

const rutas = new Map(); // los trazados fijos se arman una sola vez
const ruta = (d) => { let r = rutas.get(d); if (!r) rutas.set(d, (r = new Path2D(d))); return r; };
/** Un tubo de neón: el trazado d en el color dado (k: px reales por unidad, para el difuminado). */
export function neon(c, k, color, modo, d, ancho = 2) {
  const [nucleo, halo, alfa] = NEON[color][modo], r = ruta(d);
  c.save(); c.shadowColor = `rgba(${halo},${alfa})`; c.shadowBlur = 5 * k; c.strokeStyle = `rgba(${halo},${alfa})`;
  c.lineWidth = ancho * 2.6; c.stroke(r); c.restore();
  c.strokeStyle = nucleo; c.lineWidth = ancho; c.stroke(r);
}

// ---------- Trineo ----------
const TRINEO = {
  // Costado: respaldo alto con voluta atrás, fondo redondeado y la proa que sube y se enrolla
  caja: 'M -132 -38 C -138 -46 -150 -40 -147 -30 C -144 -12 -140 8 -124 20 L -64 20 C -46 20 -38 8 -34 -6 ' +
    'C -31 -16 -26 -22 -19 -22 C -12 -22 -10 -14 -14 -11 C -17 -8 -21 -10 -20 -14 ' +
    'M -132 -38 C -128 -34 -131 -28 -137 -29 M -145 -12 C -120 -6 -78 -6 -36 -10',
  // Filete rojo del costado, con una voluta al medio
  filete: 'M -138 6 C -112 12 -72 12 -46 4 M -96 7 C -95 1 -86 0 -85 5 C -85 9 -91 9 -91 6',
  // Soportes y patín, con la punta enrollada adelante y un rizo atrás
  patin: 'M -114 20 L -116 32 M -68 20 L -66 32 M -146 32 C -153 32 -155 26 -150 24 M -146 32 L -38 32 ' +
    'C -18 32 -6 24 -6 11 C -6 2 -15 0 -18 6 C -20 10 -16 14 -12 11'
};
// Regalos en la parte de atrás del trineo, detrás de Santa: uno verde abajo y uno blanco encima
const CARGA = {
  verde: 'M -134 -8 V -26 H -117 V -8',
  rojo: 'M -125.5 -26 V -8 M -125.5 -26 C -128.5 -31 -133 -30 -131.5 -27 C -130.5 -26 -127.5 -26 -125.5 -26 C -123.5 -26 -120.5 -26 -119.5 -27 C -118 -30 -122.5 -31 -125.5 -26',
  blanco: 'M -130 -27 V -37 H -119 V -27 M -124.5 -37 V -27'
};

// ---------- Santa ----------
// Sentado (de la cintura para arriba sobre el borde del trineo), mira hacia los renos: con una mano lleva las riendas y
// con la otra saluda en alto. Panza redonda, cinturón con hebilla, barba grande y gorro con pompón que flamea atrás
const SANTA = {
  rojo: 'M -110 -8 C -115 -26 -110 -40 -98 -46 ' +                                  // espalda
    'M -74 -44 C -60 -38 -57 -20 -64 -8 ' +                                         // panza
    'M -78 -42 C -70 -36 -58 -31 -48 -31 M -82 -30 C -72 -25 -61 -22 -50 -22 ' +    // brazo de las riendas
    'M -100 -42 C -110 -46 -118 -52 -122 -62 M -92 -46 C -100 -52 -108 -58 -111 -66 ' + // brazo que saluda
    'M -94 -64 C -97 -80 -103 -94 -114 -98 M -71 -63 C -76 -86 -92 -102 -108 -102 C -112 -102 -114 -100 -114 -98', // gorro
  blanco: 'M -48 -31 C -40 -34 -35 -28 -39 -23 C -41 -20 -45 -20 -50 -22 M -49 -32 L -51 -21 ' + // guante y puño
    'M -124 -64 L -110 -69 M -124 -66 C -129 -73 -128 -81 -122 -82 C -117 -83 -113 -78 -112 -69 M -125 -71 C -129 -71 -130 -68 -127 -66 ' + // mano que saluda
    'M -95 -60 C -99 -50 -97 -41 -91 -37 C -89 -32 -85 -30 -82 -33 C -78 -30 -73 -33 -73 -38 C -70 -42 -70 -48 -73 -52 ' + // barba
    'M -82 -51 C -79 -47 -74 -47 -72 -50 M -82 -51 C -84 -47 -88 -47 -90 -50 ' +    // bigote
    'M -83 -59 C -82 -61 -80 -61 -79 -59 ' +                                         // ojo, contento
    'M -97 -62 C -89 -67 -78 -67 -69 -62 ' +                                         // piel del gorro
    'M -110 -98 A 4.5 4.5 0 1 0 -119 -98 A 4.5 4.5 0 1 0 -110 -98',                  // pompón
  nariz: 'M -73 -55 A 2.4 2.4 0 1 0 -77.8 -55 A 2.4 2.4 0 1 0 -73 -55',
  cinto: 'M -112 -20 C -98 -15 -78 -15 -63 -20 M -92 -22 H -82 V -14 H -92 Z'
};

// ---------- Renos ----------
// Uno de perfil, saltando: cuerpo, cuello curvo, cabeza, orejas, cola; arnés rojo con cascabeles; cuernos aparte
const RENO = {
  cuerpo: 'M -22 -6 C -14 -12 2 -12 14 -9 C 18 -8 22 -6 24 -3 C 26 2 22 7 16 7 C 6 10 -10 10 -18 6 C -24 4 -26 -2 -22 -6 Z ' +
    'M -23 -5 C -27 -10 -31 -9 -30 -6 C -29 -4 -26 -4 -24 -4 ' +                     // cola
    'M 14 -9 C 18 -16 20 -22 24 -28 M 23 -2 C 27 -10 30 -16 33 -21 ' +               // cuello
    'M 24 -28 C 26 -34 33 -35 37 -31 C 40 -28 44 -26 46 -24 C 48 -22 46 -19 43 -19 C 39 -19 36 -20 33 -21 ' + // cabeza
    'M 26 -32 C 22 -35 18 -36 17 -34 C 19 -32 22 -31 25 -30 ' +                      // oreja
    'M 33 -29 h .1',                                                                 // ojo
  cuernos: 'M 28 -34 C 27 -42 22 -48 15 -50 M 24 -43 C 20 -42 17 -44 16 -47 M 21 -47 C 21 -51 19 -54 17 -55 ' +
    'M 32 -34 C 34 -42 33 -48 30 -53 M 33 -44 C 36 -45 38 -48 38 -51',
  arnes: 'M 15 -11 C 18 -6 21 -4 25 -3 M -3 -11 C -5 -4 -5 3 -2 9 M 15 -10 C 8 -11 2 -11 -3 -11',
  cascabeles: 'M 17 -7 h .1 M 20.5 -5 h .1 M 24 -3.5 h .1'
};
const f1 = (n) => +n.toFixed(1);
/** Las cuatro patas en la fase fi del galope: de recogidas bajo el cuerpo a estiradas, las de adelante hacia adelante. */
function patas(fi) {
  let d = '';
  const pata = (x, y, a1, a2) => { // muslo y caña, con los ángulos medidos desde la vertical (positivo: hacia adelante)
    const x1 = x + Math.sin(a1) * 10, y1 = y + Math.cos(a1) * 10, x2 = x1 + Math.sin(a2) * 12, y2 = y1 + Math.cos(a2) * 12;
    d += `M ${f1(x)} ${f1(y)} L ${f1(x1)} ${f1(y1)} L ${f1(x2)} ${f1(y2)} l ${f1(Math.sin(a2 + 1.2) * 3)} ${f1(Math.cos(a2 + 1.2) * 3)} `;
  };
  for (const [dx, df] of [[0, 0], [4, 0.6]]) {
    const s = (1 + Math.sin(fi + df)) / 2; // 0: recogidas, 1: estiradas
    pata(12 + dx, 5, 0.3 + 0.9 * s, 0.3 + 0.9 * s - (1.5 - 1.2 * s));
    pata(-16 + dx, 4, 0.3 - 1.1 * s, 0.3 - 1.1 * s - 0.9 + 0.5 * s);
  }
  return d;
}
function reno(c, k, modo, x, y, fi) {
  c.save(); c.translate(x, y - Math.sin(fi * 2) * 1.5);
  const n = (color, d, a) => neon(c, k, color, modo, d, a);
  n('naranja', RENO.cuerpo); n('naranja', patas(fi)); n('amarillo', RENO.cuernos, 1.8);
  n('rojo', RENO.arnes, 1.8); n('amarillo', RENO.cascabeles, 3.2);
  c.restore();
}
// Dónde va cada reno (el de adelante, un poco más arriba: el tiro sube) y el collar de cada uno, para las riendas
const RENOS = [[34, -18], [112, -28]];
// Riendas: de la mano de Santa al lomo del primero, y del pecho del primero al lomo del segundo
const RIENDAS = `M -39 -26 C -10 -14 14 -20 ${RENOS[0][0] - 3} ${RENOS[0][1] - 11} ` +
  `M ${RENOS[0][0] + 18} ${RENOS[0][1] - 6} C ${RENOS[0][0] + 36} ${RENOS[0][1] - 8} ${RENOS[1][0] - 20} ${RENOS[1][1] - 4} ${RENOS[1][0] - 3} ${RENOS[1][1] - 11}`;

/** El trineo completo en la fase fi del galope (radianes; los renos dan dos trancos por vuelta de fi). */
export function convoy(c, k, modo, fi) {
  const n = (color, d, a) => neon(c, k, color, modo, d, a);
  n('rojo', RIENDAS, 1.3);
  RENOS.forEach(([x, y], i) => reno(c, k, modo, x, y, fi * 2 + i * 0.8));
  n('verde', CARGA.verde); n('blanco', CARGA.blanco); n('rojo', CARGA.rojo, 1.6);
  n('rojo', SANTA.rojo); n('blanco', SANTA.blanco); n('rojo', SANTA.nariz, 1.6); n('amarillo', SANTA.cinto, 1.8);
  n('amarillo', TRINEO.caja); n('rojo', TRINEO.filete, 1.6); n('amarillo', TRINEO.patin);
}

// ---------- Piezas sueltas ----------
const REGALO = {
  caja: 'M -6 -3 V 7 H 6 V -3 M -7.5 -6 H 7.5 V -3 H -7.5 Z',
  cinta: 'M 0 -6 V 7 M 0 -6 C -3 -11 -8 -10 -6.5 -7 C -5.5 -6 -2 -6 0 -6 C 2 -6 5.5 -6 6.5 -7 C 8 -10 3 -11 0 -6'
};
export function regalo(c, k, modo, [caja, cinta]) { neon(c, k, caja, modo, REGALO.caja, 1.6); neon(c, k, cinta, modo, REGALO.cinta, 1.3); }
const COPO = 'M -4.5 0 H 4.5 M -2.25 -3.9 L 2.25 3.9 M -2.25 3.9 L 2.25 -3.9';
export function copo(c, k, modo) { neon(c, k, 'hielo', modo, COPO, 1.2); }
// Chispa de cuatro puntas, la estela que deja el trineo
const CHISPA = 'M 0 -5 C 0.6 -1 1 -0.6 5 0 C 1 0.6 0.6 1 0 5 C -0.6 1 -1 0.6 -5 0 C -1 -0.6 -0.6 -1 0 -5 Z';
export function chispa(c, k, modo, color) { neon(c, k, color, modo, CHISPA, 1); }
export function luz(c, modo, color) {
  const [nucleo, halo, alfa] = NEON[color][modo], r = c.createRadialGradient(0, 0, 0, 0, 0, 8);
  r.addColorStop(0, nucleo); r.addColorStop(0.36, nucleo); r.addColorStop(0.46, `rgba(${halo},${alfa})`); r.addColorStop(0.85, `rgba(${halo},0)`);
  c.fillStyle = r; c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2); c.fill();
}

// modo.js — interruptor de modo claro/oscuro de la barra. Un clic o Espacio (el <input> nativo) y las flechas lo
// cambian; arrastrado, fija --oscuro en línea (de 0 a 1) y la página se oscurece o aclara de a poco. Al soltarlo queda
// en el modo más cercano y el CSS anima el resto del camino. Los colores y el ícono los pone estilos.css.
import { esOscuro, fijarTema, alCambiarSistema, seguirOscuridad } from './tema.js';

const raiz = document.documentElement;
const caja = document.querySelector('.modo');
const casilla = caja.querySelector('input');
const reducido = matchMedia('(prefers-reduced-motion: reduce)');
const limitar = (p) => Math.min(1, Math.max(0, p));

const sincronizar = () => { casilla.checked = esOscuro(); };
let deslizando;
/** Pasa al modo pedido; si cambia y hay movimiento, la perilla se vuelve lente mientras se desliza. */
function elegir(oscuro) {
  if (oscuro !== esOscuro()) {
    if (!reducido.matches) {
      raiz.classList.add('modo-cambiando');
      clearTimeout(deslizando);
      deslizando = setTimeout(() => raiz.classList.remove('modo-cambiando'), 450);
    }
    fijarTema(oscuro);
  }
  sincronizar();
}

casilla.addEventListener('change', () => elegir(casilla.checked));
casilla.addEventListener('keydown', (e) => {
  const oscuro = { ArrowRight: true, ArrowLeft: false }[e.key];
  if (oscuro === undefined) return;
  e.preventDefault();
  elegir(oscuro);
});
alCambiarSistema(sincronizar);
sincronizar();

// ---------- Arrastre (guía «drag»): solo con el botón principal; desde 4 px de movimiento deja de ser un clic ----------
let arrastre = null; // { x, p, arrastrando, ultimoX, ultimoT }
let quieto;
const recorrido = () => parseFloat(getComputedStyle(caja).getPropertyValue('--recorrido')); // 64px en estilos.css

caja.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const p = parseFloat(getComputedStyle(raiz).getPropertyValue('--oscuro')) || 0; // donde va, aunque se esté animando
  arrastre = { x: e.clientX, p, arrastrando: false, ultimoX: e.clientX, ultimoT: e.timeStamp };
  caja.setPointerCapture(e.pointerId);
});

caja.addEventListener('pointermove', (e) => {
  if (!arrastre || !caja.hasPointerCapture(e.pointerId)) return;
  const dx = e.clientX - arrastre.x;
  if (!arrastre.arrastrando && Math.abs(dx) < 4) return;
  arrastre.arrastrando = true;
  raiz.classList.add('modo-arrastre');
  raiz.style.setProperty('--oscuro', limitar(arrastre.p + dx / recorrido()).toFixed(3));
  seguirOscuridad(); // el globo y el mapa 3D siguen al dedo
  // Estiramiento de la lente según la velocidad; vuelve a su forma si el dedo se detiene
  if (!reducido.matches) {
    const v = Math.abs(e.clientX - arrastre.ultimoX) / Math.max(1, e.timeStamp - arrastre.ultimoT);
    caja.style.setProperty('--estira', Math.min(0.3, v * 0.15).toFixed(3));
    clearTimeout(quieto);
    quieto = setTimeout(() => caja.style.removeProperty('--estira'), 80);
  }
  arrastre.ultimoX = e.clientX; arrastre.ultimoT = e.timeStamp;
});

let finArrastre = -Infinity;
caja.addEventListener('lostpointercapture', (e) => {
  if (arrastre?.arrastrando) {
    const p = parseFloat(raiz.style.getPropertyValue('--oscuro'));
    caja.style.removeProperty('--estira');
    // Sin la clase vuelve la transición: al quitar el valor en línea, --oscuro sigue solo desde p hasta 0 o 1
    raiz.classList.remove('modo-arrastre');
    raiz.style.removeProperty('--oscuro');
    elegir(p >= 0.5);
    finArrastre = e.timeStamp;
  }
  arrastre = null;
});

// El clic que llega justo al soltar un arrastre no debe volver a cambiar el modo
caja.addEventListener('click', (e) => { if (e.timeStamp - finArrastre < 100) e.preventDefault(); });

// tema.js — modo claro/oscuro: sigue al sistema hasta que la persona elige; la elección se guarda en el navegador.
// Lo que no pinta el CSS (el globo y el mapa 3D) lee --oscuro, el mismo número que mueve los colores de la página.
const CLAVE = 'tema';
const sistema = matchMedia('(prefers-color-scheme: dark)');
const raiz = document.documentElement;
const estilo = getComputedStyle(raiz);
try { const t = localStorage.getItem(CLAVE); if (t === 'claro' || t === 'oscuro') raiz.dataset.tema = t; } catch { /* sin almacenamiento */ }

export const hayEleccion = () => raiz.dataset.tema === 'claro' || raiz.dataset.tema === 'oscuro';
export const esOscuro = () => (hayEleccion() ? raiz.dataset.tema === 'oscuro' : sistema.matches);
export const alCambiarSistema = (fn) => sistema.addEventListener('change', () => { if (!hayEleccion()) fn(); });
/** Valor numérico de una propiedad de la raíz en este cuadro (p. ej. --oscuro o --eclipse), también a mitad de camino. */
export const leerRaiz = (nombre) => parseFloat(estilo.getPropertyValue(nombre)) || 0;
export const oscuridad = () => leerRaiz('--oscuro');

// ---------- Seguimiento de --oscuro: cada cuadro en que cambia (arrastre o transición del CSS) avisa a los oyentes ----------
const oyentes = new Set();
let ultimo = NaN, pendiente = 0, quietos = 0;
const cambiando = () => raiz.classList.contains('modo-arrastre') || raiz.getAnimations().some((a) => a.transitionProperty === '--oscuro');
function mirar() {
  pendiente = 0;
  const p = oscuridad();
  if (p !== ultimo) { ultimo = p; quietos = 0; oyentes.forEach((fn) => fn(p)); } else quietos++;
  // Unos cuadros de más: la transición nace en el cálculo de estilos que sigue al cambio de modo
  if (cambiando() || quietos < 3) pendiente = requestAnimationFrame(mirar);
}
/** Empieza a seguir --oscuro hasta que se detenga (el interruptor la llama al arrastrar; los cambios de modo, solos). */
export function seguirOscuridad() { quietos = 0; if (!pendiente) pendiente = requestAnimationFrame(mirar); }
/** Llama fn(p) con la oscuridad de cada cuadro mientras cambia, de 0 (claro) a 1 (oscuro). */
export const alCambiarOscuridad = (fn) => oyentes.add(fn);
sistema.addEventListener('change', seguirOscuridad);

export function fijarTema(oscuro) {
  raiz.dataset.tema = oscuro ? 'oscuro' : 'claro';
  try { localStorage.setItem(CLAVE, raiz.dataset.tema); } catch { /* sin almacenamiento */ }
  seguirOscuridad();
}

// app.js — la plataforma: menú lateral (se contrae a íconos; panel deslizable en pantallas angostas), vistas con su propio enlace y
// botón de modo claro/oscuro. No sabe nada de los datos: main.js escucha el evento «vista» si lo necesita.
import { icono, ponerIconos } from './iconos.js';
import { esOscuro, fijarTema } from './tema.js';

const $ = (s, r = document) => r.querySelector(s);
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
ponerIconos();

// ---------- Vistas: una a la vez; el enlace (#explorar, #proyeccion…) dice cuál ----------
const vistas = [...document.querySelectorAll('[data-vista]')];
const enlaces = [...document.querySelectorAll('.menu-lista a')];
let actual = null;

/** Muestra la vista que contiene el destino (una vista entera o un tema dentro de ella, que se abre). */
function ir(id, foco = true) {
  const destino = id ? document.getElementById(id) : null;
  if (destino && !destino.closest('[data-vista]')) return; // p. ej. «Saltar al contenido»: no cambia de vista
  const vista = destino?.closest('[data-vista]') ?? vistas[0];
  const cambiar = () => {
    vistas.forEach((v) => { v.hidden = v !== vista; });
    enlaces.forEach((a) => { if (a.hash === `#${vista.id}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    actual = vista;
    scrollTo(0, 0);
    dispatchEvent(new CustomEvent('vista', { detail: vista.id }));
  };
  // El foco va al título de la vista (o al tema pedido), para que teclado y lector sepan dónde quedaron.
  const enfocar = () => {
    if (destino && destino !== vista) {
      if (destino.matches('details')) destino.open = true;
      destino.scrollIntoView({ block: 'start', behavior: reducido ? 'auto' : 'smooth' });
      if (foco) (destino.querySelector('summary') ?? destino).focus({ preventScroll: true });
    } else if (foco) vista.querySelector('h1')?.focus({ preventScroll: true });
  };
  if (vista === actual) { enfocar(); return; }
  if (!actual || reducido || !document.startViewTransition) { cambiar(); enfocar(); return; }
  document.startViewTransition(cambiar).finished.finally(enfocar);
}
addEventListener('hashchange', () => ir(location.hash.slice(1)));
// Un enlace a la vista en la que ya se está no cambia el hash: se atiende aquí.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a && a.hash && a.hash === location.hash) { e.preventDefault(); ir(a.hash.slice(1)); }
});
ir(location.hash.slice(1), false);

// ---------- Menú: barra lateral fija en pantallas anchas; panel que se desliza en las angostas ----------
// (guía «navigation-drawer», variante que también es barra lateral: popover manual y role=dialog solo como panel)
// ☰ de la barra abre el panel en las angostas y, en las anchas, contrae el menú a solo íconos.
const app = $('.app'), menu = $('#menu'), scroller = $('.menu-scroller'), hoja = $('.menu-hoja');
const abrirBtn = $('[data-menu-abrir]'), cerrarBtn = $('[data-menu-cerrar]');
const fondo = [$('.barra'), $('main'), $('.saltar')];
const angosto = matchMedia('(max-width: 1024px)');
const abierto = () => menu.hasAttribute('aria-modal');
const contraido = () => app.dataset.menu === 'contraido';

// Cascada sin sibling-index() (guía «dynamic-sibling-animations»): cada ítem recibe su lugar a mano.
if (!CSS.supports('animation-delay: calc(sibling-index() * 1ms)')) {
  enlaces.forEach((a, i) => { a.parentElement.style.setProperty('--i', i + 1); a.parentElement.style.setProperty('--n', enlaces.length); });
}

// Pastilla del menú: el CSS la lleva a la vista bajo el cursor; aquí solo el leve tirón hacia él (con el mouse).
const lista = $('.menu-lista');
if (!reducido) {
  lista.addEventListener('pointermove', (e) => {
    const a = e.target.closest('a'); if (!a || e.pointerType !== 'mouse') return;
    const r = a.getBoundingClientRect();
    lista.style.setProperty('--tiron', `${(e.clientY - (r.top + r.height / 2)) * 0.15}px`);
  });
  lista.addEventListener('pointerleave', () => lista.style.removeProperty('--tiron'));
}

/** ☰ dice con palabras qué hará y si el menú está expandido (o el panel abierto). */
function pintarBoton() {
  const expandido = angosto.matches ? abierto() : !contraido();
  abrirBtn.setAttribute('aria-expanded', String(expandido));
  abrirBtn.setAttribute('aria-label', angosto.matches ? 'Abrir menú' : expandido ? 'Contraer menú' : 'Expandir menú');
}
function alternarContraido() {
  if (contraido()) delete app.dataset.menu; else app.dataset.menu = 'contraido';
  pintarBoton();
}

function cerrarYa() {
  if (!abierto()) return;
  menu.hidePopover();
  menu.removeAttribute('aria-modal');
  fondo.forEach((el) => { el.inert = false; });
  pintarBoton();
  abrirBtn.focus();
}
function modo() {
  if (angosto.matches) { menu.setAttribute('popover', 'manual'); menu.setAttribute('role', 'dialog'); }
  else { cerrarYa(); menu.removeAttribute('popover'); menu.removeAttribute('role'); }
  pintarBoton();
}
async function abrir() {
  menu.showPopover();
  menu.setAttribute('aria-modal', 'true');
  fondo.forEach((el) => { el.inert = true; });
  pintarBoton();
  if (!CSS.supports('scroll-initial-target', 'nearest')) {
    // Sin «scroll-initial-target» el panel aparecería ya abierto: se lleva al tope cerrado y luego entra.
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }
  scroller.scrollTo({ left: 0, behavior: 'auto' });
}
// Cerrar es deslizar el panel fuera; el observador cierra el popover cuando ya no se ve.
const cerrar = () => scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
const umbral = 1 / innerWidth;
new IntersectionObserver((ents) => { if (ents.at(-1).intersectionRatio < umbral) cerrarYa(); },
  { root: menu, threshold: [umbral, 1] }).observe(hoja);
// El oscurecido del fondo sigue al panel mientras se arrastra.
scroller.addEventListener('scroll', () => menu.style.setProperty('--menu-fondo', String(Math.max(0, 1 - scroller.scrollLeft / hoja.offsetWidth))));

abrirBtn.addEventListener('click', () => (angosto.matches ? abrir() : alternarContraido()));
cerrarBtn.addEventListener('click', cerrar);
menu.addEventListener('click', (e) => {
  if (!abierto()) return;
  if (!hoja.contains(e.target) || e.target.closest('a')) cerrar(); // toque en el fondo o elección de una vista
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && abierto()) cerrar(); });
angosto.addEventListener('change', modo);
modo();

// ---------- Modo claro/oscuro ----------
const temaBtn = $('.nav-tema');
function pintarTema() {
  const o = esOscuro();
  temaBtn.innerHTML = icono(o ? 'sun' : 'moon');
  temaBtn.setAttribute('aria-label', o ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
}
temaBtn.addEventListener('click', () => { fijarTema(!esOscuro()); pintarTema(); });
pintarTema();

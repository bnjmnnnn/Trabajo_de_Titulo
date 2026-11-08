// tema.js — modo claro/oscuro: sigue al sistema hasta que la persona elige; la elección se guarda en el navegador.
const CLAVE = 'tema';
const sistema = matchMedia('(prefers-color-scheme: dark)');
const raiz = document.documentElement;
try { const t = localStorage.getItem(CLAVE); if (t === 'claro' || t === 'oscuro') raiz.dataset.tema = t; } catch { /* sin almacenamiento */ }

export const hayEleccion = () => raiz.dataset.tema === 'claro' || raiz.dataset.tema === 'oscuro';
export const esOscuro = () => (hayEleccion() ? raiz.dataset.tema === 'oscuro' : sistema.matches);
export const alCambiarSistema = (fn) => sistema.addEventListener('change', () => { if (!hayEleccion()) fn(); });
export function fijarTema(oscuro) {
  raiz.dataset.tema = oscuro ? 'oscuro' : 'claro';
  try { localStorage.setItem(CLAVE, raiz.dataset.tema); } catch { /* sin almacenamiento */ }
  dispatchEvent(new Event('tema'));
}

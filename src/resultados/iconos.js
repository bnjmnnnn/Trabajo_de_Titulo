// iconos.js — íconos Phosphor (regular) empaquetados al compilar. Una sola lista para toda la plataforma.
const iconos = import.meta.glob('/node_modules/@phosphor-icons/core/assets/regular/{sun,moon,arrow-right,caret-left,caret-right,play,pause,target,database,tree-structure,trend-up,warning,download-simple,x,info,list,squares-four,map-trifold,chart-bar-horizontal,book-open-text,question,plus,minus}.svg', { query: '?raw', import: 'default', eager: true });

export const icono = (n) => iconos[`/node_modules/@phosphor-icons/core/assets/regular/${n}.svg`] ?? '';
export const ponerIconos = (raiz = document) => raiz.querySelectorAll('i[data-icon]').forEach((i) => { if (!i.innerHTML) i.innerHTML = icono(i.dataset.icon); });

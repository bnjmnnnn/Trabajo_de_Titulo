// cascabeles.js — El sonido del trineo de Santa: cascabeles sintetizados, sin archivos de audio. sintetizar() es puro
// (devuelve las muestras). El reproductor crea el contexto de audio recién con el primer clic, toque o tecla de la
// persona, porque los navegadores no dejan sonar nada antes: hasta entonces, Santa pasa en silencio.

/** Números al azar repetibles (mulberry32): el mismo sonido cada vez. */
function azar(semilla) {
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Un cascabel suena agudo y metálico: varios parciales que no son armónicos y se apagan rápido, los más agudos antes.
// [razón con la fundamental, amplitud, cuánto dura respecto de la fundamental]
const PARCIALES = [[1, 1, 1], [1.52, 0.6, 0.8], [2.21, 0.45, 0.6], [2.93, 0.3, 0.45], [3.7, 0.18, 0.35]];
export const DURACION = 6; // segundos: entra cuando el trineo asoma y se apaga mientras cruza

/** Las muestras del sonido a sr muestras por segundo: un manojo de cascabeles sacudido al trote de los renos. */
export function sintetizar(sr, dur = DURACION, semilla = 7) {
  const r = azar(semilla), n = Math.floor(sr * dur), out = new Float32Array(n);
  const campanas = Array.from({ length: 9 }, () => 2300 + r() * 2600); // nueve cascabeles, cada uno con su tono
  const golpe = (t0, f0, amp) => {
    const i0 = Math.floor(t0 * sr), tau = 0.05 + r() * 0.07;
    for (const [razon, a, dura] of PARCIALES) {
      const w = 2 * Math.PI * f0 * razon / sr, fase = r() * 2 * Math.PI, caida = 1 / (tau * dura * sr);
      for (let j = 0, m = Math.min(n - i0, Math.ceil(4 / caida)); j < m; j++) out[i0 + j] += amp * a * Math.exp(-j * caida) * Math.sin(w * j + fase);
    }
    // el golpe de la bolita dentro del cascabel: un chasquido corto de ruido
    for (let j = 0, m = Math.min(n - i0, Math.floor(sr * 0.004)); j < m; j++) out[i0 + j] += amp * 0.5 * (r() * 2 - 1) * (1 - j / m);
  };
  // Una sacudida cada cuarto de segundo, más fuerte de a dos (el trote); en cada una suenan varios casi juntos
  for (let t = 0.05, i = 0; t < dur - 0.3; t += 0.23 + (r() - 0.5) * 0.03, i++) {
    for (let k = 0; k < 6; k++) golpe(t + r() * 0.035, campanas[Math.floor(r() * campanas.length)], (i % 2 ? 0.55 : 1) * (0.4 + r() * 0.6));
  }
  // Entra en 0,4 s y se apaga en el último 1,6 s; el máximo queda en 0,9
  let max = 0;
  for (let j = 0; j < n; j++) { const t = j / sr; out[j] *= Math.min(1, t / 0.4, (dur - t) / 1.6); max = Math.max(max, Math.abs(out[j])); }
  if (max) for (let j = 0; j < n; j++) out[j] *= 0.9 / max;
  return out;
}

// ---------- Reproductor ----------
let ctx = null, sonido = null;
const EVENTOS = ['pointerdown', 'keydown'];
// Calcular el sonido toma una décima de segundo: se hace en un rato libre después del primer clic, no cuando sale Santa
function preparar() {
  if (sonido) return;
  const m = sintetizar(ctx.sampleRate); sonido = ctx.createBuffer(1, m.length, ctx.sampleRate); sonido.copyToChannel(m, 0);
}
function abrir() {
  if (typeof AudioContext === 'undefined') return;
  try { ctx = new AudioContext(); } catch { return; }
  for (const ev of EVENTOS) removeEventListener(ev, abrir, true);
  (globalThis.requestIdleCallback ?? setTimeout)(preparar);
}
if (typeof addEventListener === 'function') for (const ev of EVENTOS) addEventListener(ev, abrir, true);

/** Suena una vez (si la persona ya tocó la página). Devuelve cómo mover el sonido de lado a lado (-1 a 1) y pararlo. */
export function sonar(volumen = 0.35) {
  if (!ctx) return null;
  if (ctx.state === 'suspended') ctx.resume();
  preparar();
  const fuente = ctx.createBufferSource(), lado = ctx.createStereoPanner(), vol = ctx.createGain();
  fuente.buffer = sonido; vol.gain.value = volumen;
  fuente.connect(lado).connect(vol).connect(ctx.destination); fuente.start();
  return {
    lado: (x) => lado.pan.setTargetAtTime(Math.max(-1, Math.min(1, x)), ctx.currentTime, 0.1),
    parar: () => { vol.gain.setTargetAtTime(0, ctx.currentTime, 0.08); fuente.stop(ctx.currentTime + 0.4); }
  };
}

// datos.js — lee los resultados directamente de la carpeta modelos/ (CSV de cada modelo).
// Nada se inventa aquí: cada cifra sale de un archivo de modelos/ o de una cuenta sobre ellos.

// CODREGEO de TT1 (norte a sur, 1 = Arica … 7 = RM … 16 = Magallanes) → código INE del mapa.
const CODREGEO_A_INE = { 1: 15, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 13, 8: 6, 9: 7, 10: 16, 11: 8, 12: 9, 13: 14, 14: 10, 15: 11, 16: 12 };

const RUTAS = {
  conteoPrueba: 'modelos/conteo_random_forest/predicciones_test_conteo_crecimiento.csv',
  conteoProy: 'modelos/conteo_random_forest/proyeccion_modelo_2024_2028.csv',
  conteoMet: 'modelos/conteo_random_forest/metricas_conteo_crecimiento.csv',
  gbPred: 'modelos/modelo_4_gradient_boosting/predicciones_gb.csv',
  gbMet: 'modelos/modelo_4_gradient_boosting/metricas_modelo4.csv',
  gb5: 'modelos/modelo_4_gradient_boosting/metricas_gb_5var.csv',
  gbProy: 'modelos/modelo_4_gradient_boosting/proyeccion_gb_2024_2028.csv'
};
export const ARCHIVOS = RUTAS;

// Copia de respaldo de los mismos CSV, empaquetada al compilar. Solo se usa si la página no puede
// pedir los archivos (por ejemplo, el build de un solo archivo abierto sin servidor).
const RESPALDO = import.meta.glob('/modelos/*/*.csv', { query: '?raw', import: 'default', eager: true });

function csv(texto) {
  const [cab, ...filas] = texto.trim().split(/\r?\n/);
  const cols = cab.split(',');
  return filas.filter(Boolean).map((f) => Object.fromEntries(f.split(',').map((v, i) => [cols[i], v])));
}
async function leer(ruta) {
  try {
    const r = await fetch(new URL(ruta, document.baseURI), { cache: 'no-store' });
    if (r.ok) return csv(await r.text());
    if (!RESPALDO[`/${ruta}`]) throw new Error(`no se encontró ${ruta} (HTTP ${r.status})`);
  } catch (e) {
    if (!RESPALDO[`/${ruta}`]) throw e;
  }
  return csv(RESPALDO[`/${ruta}`]);
}
const ine = (f) => CODREGEO_A_INE[Number(f.CODREGEO)];

// Números en es-CL con signo menos tipográfico (sin guiones en el texto).
export const fmtNum = (x, d = 0, signo = false) => x.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: signo ? 'exceptZero' : 'auto' }).replace('-', '−');
// Suma de un campo (v u obs) sobre los valores de un año: Map(ine → {v, obs?}).
export const sumar = (valores, k = 'v') => [...valores.values()].reduce((s, x) => s + x[k], 0);

/**
 * Devuelve los dos modelos con la misma forma:
 * { id, nombre, unidad, escala, anios: [{anio, origen, valores: Map(ine → {v, obs?})}], skill: {anio: s} }
 * Los archivos se leen una sola vez: el explorador y el hero comparten la misma promesa.
 */
let carga;
export const cargarModelos = () => (carga ??= leerModelos());

async function leerModelos() {
  const [cp, cy, cm, gp, gm, g5, gy] = await Promise.all(Object.values(RUTAS).map(leer));

  // ---- Conteo · Random Forest (personas) ----
  const registro2022 = new Map(cp.map((f) => [ine(f), { v: Number(f.estimation_lag1) }]));
  const prueba2023 = new Map(cp.map((f) => [ine(f), { v: Number(f.pred_random_forest_conteo), obs: Number(f.estimation) }]));
  const proy = {};
  for (const f of cy) (proy[f.ANIO] ??= new Map()).set(ine(f), { v: Number(f.estimacion_proyectada) });
  // Skill de Murphy: 1 − MSE del modelo / MSE de repetir el año anterior (persistencia), en el test 2023.
  const rf = cm.find((f) => f.modelo === 'random_forest_conteo' && f.split === 'test');
  const msePers = cp.reduce((s, f) => s + (Number(f.estimation) - Number(f.estimation_lag1)) ** 2, 0) / cp.length;
  const conteo = {
    id: 'conteo', nombre: 'Conteo', algoritmo: 'Random Forest',
    pregunta: '¿Cuántas personas inmigrantes hay en cada región?',
    unidad: 'personas', decimales: 0, escala: 'secuencial', etiquetaProy: 'Proyección (escenario)',
    anios: [
      { anio: 2022, origen: 'registro', valores: registro2022 },
      { anio: 2023, origen: 'prueba', valores: prueba2023 },
      ...Object.keys(proy).sort().map((a) => ({ anio: Number(a), origen: 'proyeccion', valores: proy[a] }))
    ],
    skill: { 2023: 1 - Number(rf.rmse) ** 2 / msePers },
    r2: { 2023: Number(rf.r2) }, rmse: { 2023: Number(rf.rmse) }
  };

  // ---- Redistribución · Gradient Boosting (puntos porcentuales de participación) ----
  const gbAnios = {};
  for (const f of gp) (gbAnios[f.ANIO] ??= new Map()).set(ine(f), { v: 100 * Number(f.predicho), obs: 100 * Number(f.redistribucion) });
  // Proyección 2024-2028 (proyectar_gb_2024_2028.py): mismas condiciones promedio 2021-2023 que el conteo.
  // Las cuotas proyectadas se suman región por región y no dan exactamente 100 %: se normalizan, y el cambio de
  // cada año se mide entre cuotas normalizadas. `cuota` va en % del total de las 16 regiones.
  const gbProy = {}, cuotas = {};
  for (const f of gy) (cuotas[f.ANIO] ??= new Map()).set(ine(f), Number(f.rate_proyectado));
  let previa = new Map(gp.filter((f) => f.ANIO === '2023').map((f) => [ine(f), 100 * Number(f.rate)]));
  for (const a of Object.keys(cuotas).sort()) {
    const suma = [...cuotas[a].values()].reduce((s, x) => s + x, 0);
    const actual = new Map([...cuotas[a]].map(([c, x]) => [c, 100 * x / suma]));
    gbProy[a] = new Map([...actual].map(([c, x]) => [c, { v: x - previa.get(c), cuota: x }]));
    previa = actual;
  }
  const seleccionadas = gm.filter((f) => f.pregunta === 'redistribucion' && f.conjunto === 'seleccionadas');
  const modeloGb = g5;
  const skillGb = Object.fromEntries(modeloGb.map((f) => [f.anio_test, Number(f.skill)]));
  const rmseGb = Object.fromEntries(modeloGb.map((f) => [f.anio_test, 100 * Number(f.rmse)]));
  const distribucion = {
    id: 'distribucion', nombre: 'Distribución', algoritmo: 'Gradient Boosting',
    pregunta: '¿Qué regiones ganan o pierden parte del total de las 16 regiones?',
    unidad: 'pp', decimales: 2, escala: 'divergente', etiquetaProy: 'Proyección (escenario)',
    anios: [
      ...Object.keys(gbAnios).sort().map((a) => ({ anio: Number(a), origen: 'prueba', valores: gbAnios[a] })),
      ...Object.keys(gbProy).sort().map((a) => ({ anio: Number(a), origen: 'proyeccion', valores: gbProy[a] }))
    ],
    skill: skillGb, rmse: rmseGb
  };

  // Comparación de algoritmos (para la sección de evidencia)
  // Comparación de algoritmos con seis variables y ablación de cinco variables.
  const compGb = seleccionadas.filter((f) => f.anio_test === '2023')
    .map((f) => ({ modelo: f.modelo === 'gradient_boosting' ? 'gradient_boosting_6' : f.modelo, skill: Number(f.skill) }));
  const final23 = modeloGb.find((f) => f.anio_test === '2023');
  if (final23) compGb.push({ modelo: 'gradient_boosting_5', skill: Number(final23.skill) });
  const pers = gm.find((f) => f.pregunta === 'redistribucion' && f.anio_test === '2023' && f.modelo === '-');
  const compConteo = cm.filter((f) => f.split === 'test').map((f) => ({ modelo: f.modelo.replace('_conteo', ''), skill: 1 - Number(f.rmse) ** 2 / msePers, rmse: Number(f.rmse) }));

  return { modelos: [conteo, distribucion], comparacion: { conteo: compConteo, distribucion: compGb, persistencia: pers ? Number(pers.skill) : 0 } };
}

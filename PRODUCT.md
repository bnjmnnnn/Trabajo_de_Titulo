# PRODUCT — Atlas Predictivo Chile

## Qué es
Plataforma web interactiva de un Trabajo de Título: predicción de la población inmigrante por región en Chile
con modelos de aprendizaje automático. Dos modelos, cada uno con su unidad:
- **Cantidad · Conteo RF** (Random Forest): personas inmigrantes por región. Prueba 2023 (skill +0,744 contra
  persistencia) y escenario 2024–2028 con las condiciones promedio de 2021–2023 (3.183.352 personas en 2028).
- **Redistribución · Modelo 4** (Gradient Boosting): cambio en la participación de cada región sobre el total
  (puntos porcentuales; escala divergente: gana / pierde).

16 regiones continentales, de Arica y Parinacota a Magallanes. La Metropolitana concentra ~1 de cada 2 personas.

## Cómo se recorre
Una barra superior (menú y modo claro u oscuro) y un menú lateral con cinco vistas: **Resumen** (globo grande con
las cifras de cada región y, debajo, el problema y las cifras clave), **Explorar** (modelo, año, región, mapa 3D o
2D, ranking y detalle), **Evidencia** (cada modelo frente a repetir el año anterior), **Metodología y decisiones** y
**Preguntas y datos** (con las descargas). Cada vista y cada estado del explorador tienen su enlace.

## Audiencia y escena
- La comisión evaluadora durante la defensa, en proyector (lectura a distancia, presentación en vivo).
- Cualquier persona con el link público, en computador o celular, explorando sola.

## Lo que el visitante debe lograr
Entender en segundos dónde se concentra la población inmigrante, cómo cambia año a año, y qué es registro,
qué es prueba del modelo y qué es proyección. Comparar regiones y modelos sin perderse.

## Verdad y restricciones
- Los datos vienen de los CSV de `modelos/` (los lee `src/resultados/datos.js`). No inventar cifras.
- Distinguir registro, prueba y proyección. La proyección es un escenario condicionado a sus supuestos.
- Tema social: tratar a las personas como personas, no como "flujos" amenazantes.
- Stack: Vite + JS vanilla + Three.js + d3-geo. Sin framework.
- Los prototipos y diseños anteriores no forman parte del repositorio (viven en `prototipos/`, ignorada por git).

## Tono pedido
Expresivo y audaz: debe impresionar al primer vistazo, con movimiento y reactividad, sin caer en el look
genérico de IA.

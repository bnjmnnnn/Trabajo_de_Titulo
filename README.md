# Modelos de predicción de conteo y distribución de inmigrantes

Sitio del Trabajo de Título: presenta los resultados de dos modelos que estiman la población inmigrante
por región en Chile, para la comisión y para quienes diseñan política pública.

## Página
| Página | Qué es |
| :-- | :-- |
| `index.html` | Plataforma con menú lateral y cinco vistas: Resumen, Explorar (conteo y redistribución por año, mapa 3D o 2D, ranking y detalle regional), Evidencia, Metodología y decisiones (fuentes, pruebas y supuestos de proyección) y Preguntas y datos. |

## Datos
La plataforma lee en vivo los CSV de `modelos/` (ver `modelos/README.md`). Si se reentrenan los
modelos y se reemplazan esos archivos, la página muestra los nuevos resultados sin cambiar código.
El build copia los CSV y JSON a `dist/modelos/` y además guarda una copia de respaldo dentro del JavaScript,
que se usa solo si la página no puede pedir los archivos (por ejemplo, el build de un solo archivo).

## Comandos
```bash
npm run dev           # desarrollo en http://127.0.0.1:5173
npm run build         # dist/ con la plataforma y los CSV de los modelos
npm run build:single  # dist-single/index.html autocontenido (la plataforma en un solo archivo)
```

## Despliegue

Cloudflare Pages está conectado al repositorio de GitHub. Los pushes a `main` activan
la compilación y el despliegue de producción. Cloudflare ejecuta `npm run build`
y publica el contenido de `dist/`.

## Modo navideño
Del 1 de diciembre al 31 de enero, Santa da una vuelta al globo del Resumen en su trineo con renos: suenan
cascabeles, tira nieve y regalos, enciende luces en la tierra por donde pasa y saluda. Sale a los 30 segundos de abrir
el Resumen y después cada 5 minutos. El botón «Santa» del globo cambia cada cuánto pasa (1, 2, 5 o 10 minutos), lo
llama al momento, quita el sonido o lo apaga; la elección queda guardada en el navegador. Es decoración: no usa datos.
- `src/hero/santa.js`: el dibujo de neón (trazados SVG).
- `src/hero/cascabeles.js`: el sonido, sintetizado en el navegador (sin archivos de audio). Los navegadores no dejan
  sonar nada hasta el primer clic, toque o tecla en la página: antes, Santa pasa en silencio.
- `src/hero/navidad.js`: cuándo sale, la animación y el botón. `MODO_NAVIDENO = false` lo apaga del todo y
  `TEMPORADA` fija las fechas.

Con «Reducir movimiento» no aparece ni hay botón.

## Notas del mapa
- Códigos de región oficiales: 15 Arica y Parinacota · 1 Tarapacá · 2 Antofagasta · 3 Atacama ·
  4 Coquimbo · 5 Valparaíso · 13 Metropolitana · 6 O'Higgins · 7 Maule · 16 Ñuble · 8 Biobío ·
  9 La Araucanía · 14 Los Ríos · 10 Los Lagos · 11 Aysén · 12 Magallanes.
- Límites regionales: BCN vía github.com/caracena/chile-geojson, simplificados (~1 km) para la web.
  Se omiten Rapa Nui, Juan Fernández y el Territorio Antártico (el valor regional se ve igual en el continente).
- La altura es una exageración visual, no una distancia. La escala es fija para todo el horizonte temporal
  (logarítmica en el conteo), así los años se pueden comparar entre sí.

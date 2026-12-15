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

GitHub Actions compila y publica `dist/` en Cloudflare Pages con cada push a `main`
(producción) o `develop` (vista previa). El workflow también se puede iniciar desde la pestaña Actions.
Usa la variable de repositorio `CLOUDFLARE_ACCOUNT_ID` y el secreto `CLOUDFLARE_API_TOKEN`
con permiso **Cloudflare Pages → Edit** para la cuenta del proyecto.

## Notas del mapa
- Códigos de región oficiales: 15 Arica y Parinacota · 1 Tarapacá · 2 Antofagasta · 3 Atacama ·
  4 Coquimbo · 5 Valparaíso · 13 Metropolitana · 6 O'Higgins · 7 Maule · 16 Ñuble · 8 Biobío ·
  9 La Araucanía · 14 Los Ríos · 10 Los Lagos · 11 Aysén · 12 Magallanes.
- Límites regionales: BCN vía github.com/caracena/chile-geojson, simplificados (~1 km) para la web.
  Se omiten Rapa Nui, Juan Fernández y el Territorio Antártico (el valor regional se ve igual en el continente).
- La altura es una exageración visual, no una distancia. La escala es fija para todo el horizonte temporal
  (logarítmica en el conteo), así los años se pueden comparar entre sí.

# DESIGN — Modelos de predicción de conteo y distribución de inmigrantes

Sistema visual de la portada (`index.html`), construido con la skill `landing-page-design`. La fuente de verdad
es el código: `src/resultados/estilos.css`, `src/resultados/main.js` y `src/hero/globo.*`. Sigue la preferencia
de modo claro u oscuro del sistema y la persona puede cambiarla con el botón de la barra. El cambio no recarga la
página: los colores del mapa y de las barras se repintan en su lugar (300 ms) y nada se mueve.

## Idea
Un informe de resultados que se explora, no un dashboard: una pregunta por modelo, el año como control
principal y cada cifra marcada como registro, prueba del modelo o proyección (escenario). Tema claro y sobrio
para leer en proyector y en celular.

## Color (fondos planos, tema claro)
| Rol | Valor |
|---|---|
| Fondo | `#fafaf9` · superficie `#ffffff` · borde `#e7e5e4` |
| Texto | `#1c1917` · secundario `#57534e` |
| Acento (conteo, prueba, "gana") | `#0f766e`, suave `#dcf1ed` |
| Proyección (escenario) | `#a84d08`, suave `#fbe7c6` |
| "Pierde" (distribución) | `#c2410c`, suave `#fde3d3` |
| Rampa secuencial | `#e6f4f1 #a7dccf #4db3a2 #0f766e #0b4a45` |

Único degradado: el texto del título principal (`#000` → `#666`).

Todo texto de color cumple 4,5:1 sobre su fondo, también en las etiquetas suaves (`#a84d08` sobre `#fbe7c6`,
`#0f766e` sobre `#dcf1ed`). Un error del modelo va en color neutro, no en el verde de la prueba, y un valor que
se muestra como 0,00 no lleva signo ni color.

## Tipografía
Geist en todo el sitio; Geist Mono solo para cifras. Estilos con nombre de la skill (`heading-1` … `caption-5`),
tamaños de la escala de Tailwind en `rem`, sin cursivas ni pesos 900, sin guiones en el texto. **Ningún texto
baja de 14 px** (`0.875rem`): la portada se lee en proyector.

## Espaciado y forma
Solo los pasos 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80 y 96 px. Tarjetas `16px` de radio; elementos internos
con la fórmula radio exterior menos separación. Botones principales 8 × 12 px.

## Componentes
- **Hero**: globo de puntos con Chile destacado y un pin pequeño en el centro de cada región (el activo, más
  grande y con halo); al lado, una tarjeta por región en el orden del registro 2023: puesto, registro 2023, parte
  del total registrado y proyección 2028 en naranjo, con una nota que explica registro y proyección. Todas las
  cifras salen de los CSV. Recorre las regiones sola cada 5,6 s, con un botón visible para pausar, y se detiene
  con el cursor o el foco encima; con «Reducir movimiento» no arranca sola. Usa los colores de `estilos.css`.
- **Menú flotante** translúcido con desenfoque; en celular, panel a pantalla completa con enlaces escalonados.
- **Selector de modelo** segmentado con pastilla que se desliza.
- **Selector de año**: cada botón dice solo el año (su nombre accesible suma el origen) y debajo una fila de
  tramos alineada con los botones («registro» · «prueba» · «proyección 2024–2028»); flechas, teclado y
  "Recorrer años". En el celular caben los siete años sin deslizar: sobre ellos quedan las rayas de color y los
  nombres pasan a una leyenda.
- **Mapa 3D** (motor `src/motor/mapa3d.js`), siempre vertical como Chile, con encuadres por zona y detalle al
  hacer clic. Sobre 1024 px queda **fijo al costado** (`sticky`) mientras se recorren las cifras y el ranking, a
  la derecha: cada cambio se ve en el mapa. Su alto llega a 560 px, pero la tarjeta entera cabe bajo la barra
  (`100dvh`): en un proyector de 720 px se ve completa. Hasta 1024 px, todo en una columna.
- **Entrada del mapa**: hasta que se ve, las regiones quedan planas y en gris; la primera vez que entra en
  pantalla crecen y toman su color (1,2 s, una sola vez). Con «Reducir movimiento» aparecen ya en su altura y
  su color.
- **Problema**: verde azulado oscuro con texto claro en los dos modos; mide lo mismo que la columna de beneficios.
  Lleva una **franja** con el crecimiento 2022–2023 de cada región (16 barras de mayor a menor, alto lineal desde
  cero, los extremos en `#2dd4bf` y una línea discontinua con el del país). Cifras y franja salen del CSV.
- **Ranking** de 16 filas que se reordenan con `transform`; barra centrada cuando hay valores negativos. El largo
  de la barra es **lineal** (proporcional al valor del año); en el conteo, cada fila suma su parte del total. La
  escala logarítmica queda solo en el mapa y su leyenda, para distinguir a las regiones chicas.
- **Serie del detalle**: barras lineales respecto del máximo de la propia región.
- **Evidencia**: las dos tarjetas comparten el eje (de −0,25 a 1, el cero en el mismo lugar); un skill menor se
  dibuja cortado en el borde, con una doble raya y su valor. Bajo las barras, una lectura corta con las cifras de
  las métricas (error en personas del conteo; los años de prueba de la distribución). El gris de las barras es
  `--barra`, para que en oscuro el elegido siga en verde y la barra negativa en naranjo.
- **¿Dónde se equivoca el conteo?**: tercera tarjeta de Evidencia, a todo el ancho. Diferencia de la prueba 2023
  con el registro de cada región (en % del registro), con las mismas filas de barras; sobre 720 px, dos columnas
  de 8 con el mismo ancho de nombres. Las barras usan `--pierde` (no el suave): aquí son el dato.
- **Beneficios**: cada tarjeta abre con un dato real en vez de un ícono: la cifra grande (`.kpi-valor`) con el
  color de su origen (registro neutro, prueba verde, proyección naranjo) y una línea que dice qué es.
- **Frase grande** que se activa palabra por palabra al hacer scroll.

## Accesibilidad
En pantallas táctiles (`pointer: coarse`) todo control mide al menos 44 px. Cada control dice con palabras qué
hace; el color nunca es la única marca.

## Movimiento
Curva `cubic-bezier(.22, 1, .36, 1)`, 500 ms para posición y 300 ms para color. Revelado de secciones con
`IntersectionObserver`, una sola vez. `prefers-reduced-motion` quita el movimiento y deja los cambios de opacidad.

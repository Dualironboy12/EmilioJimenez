# Etapa 2 — Pruebas locales del Portafolio Metro

Fecha: 18 de diciembre de 2026 · Commit evaluado: `c1b900a` (rama local, sin desplegar).

## Resumen

| Criterio de aceptación | Resultado |
|---|---|
| `pnpm check` | 0 errores, 0 advertencias |
| `pnpm test:unit` (Vitest) | 52/52 en 4 archivos |
| `pnpm test:e2e` (Playwright, 5 proyectos) | 370 aprobadas, 0 fallidas, 615 omitidas a propósito |
| axe (Playwright + 2 MCP) | 0 violaciones en todas las rutas probadas |
| Lighthouse ≥ 95 (Central, línea, estación, lectura) | 100 / 100 / 100 / 100 en escritorio y móvil |
| Arrastre, zoom y trenes a 4× CPU | 0 tareas largas, 0 errores de consola, 60 fps |
| Mouse, táctil, teclado y sin JS | Cubierto por `flows`, `map-interaction` y `nojs` en los 5 proyectos |
| Comparación con Penpot | **Pendiente**: no había sesión del plugin conectada (ver abajo) |

Se construyen 77 páginas HTML estáticas (ES y EN, 6 líneas, estaciones, entradas de lectura y 404).

## Cómo reproducir

```sh
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
pnpm test          # check + unit + build + e2e
pnpm preview       # http://127.0.0.1:4321
```

## Pruebas automatizadas

### Unitarias (Vitest)

- `network.test.ts`: la red de Penpot es válida (`validateNetwork()`), sin estaciones huérfanas ni ids repetidos.
- `routes.test.ts`: cada estación y entrada tiene contenido en ES y EN, con slugs localizados y alternativos.
- `camera.test.ts`: encuadre por ruta, insets de paneles, límites y escala.
- `panzoom-trains.test.ts`: umbral de arrastre de 5 px, zoom con ancla, límites y posiciones de los trenes.

### End-to-end (Playwright)

Proyectos: `chromium-desktop`, `firefox-desktop`, `webkit-desktop`, `pixel-7` e `iphone-14`.

| Spec | Qué cubre |
|---|---|
| `flows` | Las 4 tareas (Educación, Proyectos, Contacto y Blog) de principio a fin, con mouse y táctil |
| `routing` | Atrás/Adelante, enlaces profundos, cambio de idioma conservando la ruta, 404, sin enlaces internos rotos |
| `map-interaction` | Arrastre, rueda, pellizco, doble clic, teclado (flechas, `+`, `-`, `0`), botones, clic suprimido tras arrastrar, pista de arrastre |
| `motion` | Pausa persistente de los trenes, trenes ocultos a lectores y sin interceptar clics, `prefers-reduced-motion` (trenes y cámara) |
| `theme` | Tema del sistema sin destello, preferencia manual persistente, colores por tema |
| `a11y` | axe en claro y oscuro en todas las rutas (Chromium escritorio) y muestra en el resto; orden de foco, enlace de salto, objetivos ≥ 44 px |
| `nojs` | Navegación completa y contenido legible sin JavaScript |
| `visual` | 16 capturas de referencia (4 pantallas × 2 temas × escritorio/Pixel 7), solo Chromium |

Las 615 omisiones son intencionales: axe completo y capturas visuales solo corren en Chromium, y las pruebas de puntero o táctil solo en los proyectos que aplican.

## Pasada con MCP

### Lighthouse (chrome-devtools MCP y CLI)

El `lighthouse_audit` del MCP no incluye la categoría Performance, así que esa se midió con `npx lighthouse`.

| Página | Rendimiento | Accesibilidad | Buenas prácticas | SEO |
|---|---|---|---|---|
| Central `/es/` | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 |
| Línea `/es/educacion/` | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 |
| Estación `/es/contacto/correo/` | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 |
| Lectura `/es/proyectos/destacados/proyecto-alfa/` | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 |

Valores en formato escritorio / móvil. FCP y LCP: 0.2–0.3 s en escritorio y 0.8–0.9 s en móvil; TBT 0–50 ms; CLS 0.

### Rendimiento a 4× CPU (chrome-devtools MCP)

Con `emulate` a 4× de CPU, un script hizo 2 s de trenes, 2 s de arrastre, zoom con rueda, botones y navegación entre rutas.

| Vista | Tareas largas | Fotograma p50 / peor | Consola |
|---|---|---|---|
| Escritorio 1440×900 | 0 | 16.7 / 16.8 ms | Sin mensajes |
| Móvil 390×844 | 0 | 16.7 ms | Sin mensajes |

La primera medición en escritorio daba 33 ms (30 fps). La causa era que cada movimiento del arrastre reescribía las variables `--k` y `--g` del SVG, lo que invalidaba el estilo de todas las etiquetas. Ahora solo se reescriben cuando cambia la escala (commit `c1b900a`). Todas las peticiones de red respondieron 200 o 304.

### Accesibilidad (a11y-accessibility y a11y MCP)

- `test_accessibility`: 0 violaciones en Central, línea (EN), estación y lectura, a 1440×900 y 390×844.
- `audit_webpage` con WCAG 2.0/2.1/2.2 AA y buenas prácticas sobre `/es/`: 0 violaciones.
- `get_summary`: 0 problemas en `/es/`, `/en/`, `/es/educacion/`, `/en/projects/`, `/es/contacto/correo/`, `/en/blog/articles/`, `/en/blog/articles/first-astro-project/`, `/es/proyectos/destacados/proyecto-alfa/` y la 404.
- Cada página deja 1 resultado «incompleto» de axe, que corresponde al contraste del texto del SVG sobre el mapa y que axe no puede calcular solo. Esos pares se verificaron aparte (siguiente punto).
- `check_aria_attributes` sobre el SVG del mapa: 0 violaciones (31 nodos con ARIA válido).
- `check_orientation_lock`: sin bloqueo de orientación (WCAG 1.3.4).
- `check_color_contrast` sobre los tokens finales: los 21 pares cumplen AA.

| Par | Claro | Oscuro |
|---|---|---|
| Texto / fondo | 13.78 | 15.04 |
| Texto secundario / fondo | 5.52 | 7.82 |
| Texto secundario / panel | 6.23 | 7.06 |
| Píldora «Estás aquí» | 15.55 | 15.04 |
| Chips L1–L6 | 5.01–7.19 | 5.83–10.07 |
| Trazo L4 (amarillo) / fondo | 4.50 | — |

El tema oscuro no se puede elegir desde esas herramientas, que solo reciben una URL. Por eso se cubre con axe en ambos temas en la spec `a11y` de Playwright y con los pares de contraste de arriba.

### Comparación con Penpot (pendiente)

`user-penpot` respondió «No Penpot sessions are connected». Para cerrar este punto, abre el archivo de diseño en Penpot con el plugin MCP conectado (páginas «03 Prototipo escritorio» y «04 Prototipo móvil»). Con eso exporto las pantallas con `export_shape` y las comparo con las capturas de `tests/e2e/visual.spec.ts-snapshots/`.

## Correcciones hechas durante las pruebas

- **Nombres accesibles**: la terminal y la Central tenían un `aria-label` distinto al texto visible (`label-content-name-mismatch`). Se quitó, y en zoom lejano las etiquetas se ocultan con opacidad, no con `display: none`, para conservar el nombre.
- **Objetivos táctiles**: el selector de idioma en móvil medía 44×38 y la miga «Blog» 27 px de ancho; ambos llegan ahora a 44 px. Las estaciones tienen un área de toque invisible que no se encoge con el zoom.
- **Clics interceptados**: la píldora «Estás aquí» tapaba la estación; ahora no recibe eventos de puntero.
- **Atributo duplicado**: `[data-trains]` coincidía con el mapa y con la capa de trenes; la capa pasó a `data-trains-layer`.
- **Rendimiento del arrastre**: ver la sección de 4× CPU.
- **Esquema de contenido**: `z.string().email()` (obsoleto) pasó a `z.email()`.

## Limitaciones conocidas

- **Escritorio angosto (≈1024 px)**: la vista general queda con escala ≈ 0.5, por debajo del umbral de 0.55, así que el mapa muestra solo los chips de línea y no los nombres de estación. Basta un paso de zoom para verlos. Se puede bajar el umbral o reducir el panel de leyenda si prefieres otro comportamiento.
- **Orden de foco en móvil**: el mapa aparece primero en pantalla (`order: -1`), pero en el DOM va después de los paneles. Así el lector de pantalla y el teclado llegan antes al contenido que a los ~40 enlaces del mapa, a costa de que el orden de foco no siga el orden visual en móvil.
- **Contenido de muestra**: los textos, el correo y los proyectos son marcadores en ES/EN para reemplazar.

## Notas del entorno

- Los navegadores de Playwright están en `~/.cache/ms-playwright`. El shell de Cursor apunta `PLAYWRIGHT_BROWSERS_PATH` a otra caché, por eso hay que exportarlo.
- WebKit necesitaba `libavif16`, `libgav1-1` y `libyuv0`. Se descargaron con `apt-get download` y se copiaron solo dentro de `~/.cache/ms-playwright/webkit-2413/`, sin instalar nada en el sistema.
- Los servidores MCP `chrome-devtools`, `a11y` y `a11y-accessibility` no conectan desde el IDE, aunque funcionan por stdio. Se usaron con un cliente stdio temporal; conviene revisar su arranque en Cursor más adelante.

# Propuesta de stack y arquitectura — Portafolio Metro

## Recomendación

Construir el portafolio con **Astro, TypeScript, Markdown, SVG y CSS**, y publicarlo en alojamiento estático con HTTPS. Cada línea y estación tendrá una página HTML con URL propia. El mapa será la navegación principal: el navegador añadirá el desplazamiento, el zoom y los trenes sin que la lectura ni los enlaces dependan de JavaScript.

La [descripción inicial](Descripcion%20inicial.txt) define la Estación Central como portada y seis líneas: Sobre mí, Educación, Experiencia laboral, Proyectos, Contacto y Blog. Del [boceto visual](Gemini_Generated_Image.jpeg) conviene conservar la composición radial, la retícula, el color por línea, las terminales rotuladas y la leyenda lateral. El buscador y los tiempos de lectura aparecen en el boceto, pero no son necesarios para la primera versión.

## Stack

- **Astro con generación estática:** produce el HTML de la portada, las líneas, las estaciones y los artículos durante la compilación. Esas páginas se pueden compartir, abrir directamente e indexar sin depender del mapa interactivo.
- **TypeScript:** define la red, construye las rutas y controla la cámara y los trenes. Al inicio no hace falta incorporar un framework adicional para la interfaz ni una biblioteca de animación.
- **Markdown en colecciones de contenido de Astro:** guarda los textos del portafolio y los artículos junto al código. Cada entrada tiene metadatos validados, como identificador, idioma, título y descripción; los artículos también tienen fecha de publicación.
- **SVG en línea y CSS:** un solo mapa vectorial dibuja vías, estaciones, etiquetas y trenes. Las variables CSS definen los temas claro y oscuro, el contraste y los colores de las líneas.
- **Alojamiento estático con CDN:** el despliegue publica el resultado de la compilación. La primera versión no necesita servidor de aplicación, base de datos ni CMS. En Contacto se pueden publicar correo y perfiles; si se necesita enviar mensajes desde el sitio, se añade un servicio de formularios como pieza independiente.

## Rutas y contenido

- **Portada:** `/es/` y `/en/` muestran la red completa con la Estación Central como punto de partida. `/` dirige a `/es/`; el selector permite cambiar de idioma.
- **Línea:** `/es/educacion/` y `/en/education/` enfocan la línea y muestran su introducción y su índice de estaciones.
- **Estación:** `/es/educacion/licenciatura/` y `/en/education/degree/` enfocan la estación y muestran su contenido en un panel HTML. Los subtítulos dentro de ese contenido pueden tener anclas; solo necesitan una estación propia si deben aparecer en el mapa.
- **Artículo:** `/es/blog/entradas/mi-articulo/` abre una página de lectura con un enlace de regreso a su estación. Las estaciones del Blog agrupan categorías como Artículos, Tutoriales, Reflexiones y Guías; publicar una entrada no añade un nodo al mapa.

La URL es la fuente de verdad para el idioma y la selección. Los enlaces del SVG y de la leyenda apuntan a las mismas rutas. Recargar, abrir un marcador o usar Atrás y Adelante debe recuperar la línea o estación correcta. El selector de idioma resuelve la página equivalente por su identificador, no traduciendo la URL. Si un artículo no tiene traducción, se indica y se ofrece el índice del Blog en el idioma elegido; no se genera una traducción aparente.

### Organización propuesta

- `src/data/metro.ts`: catálogo de líneas y estaciones con identificadores estables, trazados, colores, terminales y parámetros de trenes. La posición de cada estación se expresa como una fracción del recorrido de su línea; la misma geometría sirve para dibujar estaciones y mover trenes.
- `src/content/` y `src/content.config.ts`: fichas y artículos Markdown por idioma. Los metadatos vinculan cada ficha con su línea o estación y definen el segmento localizado de su URL.
- `src/i18n/`: configuración de idiomas y traducciones de la interfaz, como «Volver al mapa», «Pausar trenes» y las etiquetas del selector de tema.
- `src/pages/` y `src/layouts/`: generan las rutas con `getStaticPaths()` y comparten el diseño de portada, línea y estación. El diseño de lectura del Blog es independiente.
- `src/components/metro/` y `src/scripts/metro/`: separan el SVG y la leyenda del control de cámara y trenes. Ninguna línea necesita un componente propio.

La compilación debe detectar identificadores duplicados, rutas que colisionan, referencias a líneas o estaciones inexistentes y fichas del mapa sin traducción en los idiomas de lanzamiento. Añadir una estación consiste en declararla en la red y crear sus fichas localizadas; añadir una línea también requiere su trazado, color y terminal. Ninguno de los dos cambios debe requerir modificar el navegador del mapa.

## Mapa, cámara y trenes

1. **Mapa estático primero.** Astro genera el SVG y los enlaces de la leyenda. El `viewBox` inicial corresponde a la ruta: red completa en la portada, trazado con margen en una línea y entorno inmediato en una estación. Así también funciona un enlace directo sin animación.
2. **Cámara al navegar.** Entre páginas del mapa del mismo idioma, usar `ClientRouter` y `transition:persist` para conservar el SVG. Al completarse la navegación, `astro:page-load` sincroniza la selección del SVG con la nueva ruta e interpola el `viewBox` desde el encuadre actual al destino. La leyenda y el panel se actualizan con el HTML de la nueva página. Al cambiar de idioma se reemplaza el SVG para actualizar etiquetas y enlaces. El primer acceso abre el encuadre final directamente.
3. **Zoom y arrastre libres.** El mapa se comporta como un mapa digital: arrastrar con el mouse o un dedo lo mueve; la rueda, el trackpad, el pellizco, el doble clic y los botones +, – y Encuadrar cambian el zoom entre el encuadre completo y 300%. Se implementa con Pointer Events y el evento `wheel` sobre el mismo `viewBox` que usa la cámara, sin otra capa de transformación. Un movimiento de más de 5 px entre presionar y soltar cancela la navegación del clic. El desplazamiento se limita para que la red no salga de la vista, y las etiquetas conservan su tamaño. En móvil el gesto solo se captura dentro del área del mapa (`touch-action: none`), así que la página sigue desplazándose fuera de ella. Con el mapa enfocado, las flechas mueven, + y – acercan y alejan, y 0 encuadra.
4. **Trenes decorativos.** La propuesta parte de dos trenes de dos vagones por línea, desfasados entre sí y con recorrido de ida y vuelta entre la Estación Central y la terminal. Cada vagón usa un tono claro del color de su línea con borde oscuro del mismo color, para distinguirlo de la vía. Un bucle de animación calcula sus posiciones sobre las vías con geometría precalculada. Los trenes no interceptan clics; la animación se detiene cuando el mapa queda fuera de vista o la pestaña se oculta. Un control permite pausarla y `prefers-reduced-motion` desactiva el movimiento continuo y aplica el zoom de inmediato.
5. **Lectura y navegación accesibles.** En escritorio, la leyenda puede ir al costado como en el boceto; en móvil, se convierte en una lista debajo del mapa y el detalle pasa al flujo de la página. Los enlaces tienen nombres accesibles y foco visible. El número y nombre de la línea complementan el color, y la vista general puede ocultar etiquetas secundarias en pantallas estrechas sin quitar destinos de la lista. El tema sigue al sistema de forma predeterminada y permite guardar una preferencia manual.

## Orden de desarrollo y verificación

1. **Probar el flujo con una línea, dos estaciones y ambos idiomas.** Validar primero que mapa y leyenda lleguen a la misma URL, que funcionen enlaces directos y Atrás/Adelante, y que el contenido se pueda recorrer con teclado y sin JavaScript. Probar también el cambio de foco durante navegaciones seguidas y el encuadre en móvil. En este mismo paso, validar el zoom y el arrastre con mouse, trackpad, pantalla táctil y teclado, porque Penpot no permite prototiparlos.
2. **Completar las seis líneas, el Blog y ambos temas.** Comprobar que cada enlace del mapa tenga destino, que cambiar de idioma conserve la página cuando exista su traducción y que se pueda añadir una estación sin cambiar componentes.
3. **Integrar los trenes y probar la red completa en un móvil real.** Verificar que la animación no dificulte pulsar estaciones ni leer etiquetas, que se pueda pausar y que se respete la preferencia de movimiento reducido. El principal riesgo no es generar las páginas, sino lograr que seis trazados con etiquetas y trenes sigan siendo legibles en una pantalla pequeña.

Documentación de referencia: [rutas estáticas de Astro](https://docs.astro.build/en/guides/routing/), [colecciones de contenido](https://docs.astro.build/en/guides/content-collections/) y [transiciones de navegación](https://docs.astro.build/en/guides/view-transitions/).

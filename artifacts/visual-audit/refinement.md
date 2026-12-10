GATE: OPEN 43 (rounds used up)

Revisión del portfolio — 9 de diciembre de 2026

Se corrigieron problemas de alineación, tipografía, desbordamiento y navegación. El resultado anterior pertenece al verificador de plantillas de la guía de diseño: sus criterios de composición siguen abiertos y no equivalen a fallos de las pruebas del proyecto. No se aplicaron exenciones ni se modificó el verificador.

**Cambios aplicados**

- Márgenes compartidos entre cabecera, contenido, contacto y pie, con una sola definición para los contenedores.
- Portada ajustada a la primera pantalla, títulos con interlineado legible y declaración con saltos naturales en lugar de grupos arbitrarios de palabras.
- Tarjetas de proyectos alineadas; rejilla de tecnologías más compacta en tablet; dos columnas para los dos proyectos relacionados.
- Contacto con una sola hoja de estilos en inicio y casos de estudio, sin recorte de acentos y con un enlace de correo de al menos 44 px de alto.
- Pie adaptado a pantallas de 320 px y enlaces de navegación con áreas de interacción más amplias.
- Menú con bloqueo del desplazamiento de fondo, pausa de Lenis y cierre al pasar a escritorio; limpieza de eventos en los cambios de página.
- Eliminados los bucles CSS decorativos permanentes de la esfera; se conservan su entrada y respuesta al puntero.
- Acciones de exploración en español y metadatos Open Graph de título, descripción e idioma.

**Validación**

- `npm run verify`: correcto; comprobación Astro/TypeScript sin errores, 8 pruebas unitarias, 15 pruebas de salida y 5 rutas de producción verificadas. Permanece un aviso previo de deprecación de `ZodTypeAny`.
- Playwright: 72 pruebas correctas, en los proyectos de escritorio y móvil. Se usó el Chrome instalado mediante una configuración temporal, porque falta el Chromium empaquetado esperado por el comando habitual. No se instalaron dependencias ni navegadores.
- La nueva comprobación de márgenes, tarjetas y texto de contacto cubre 320, 390, 768, 1024, 1440 y 1920 px, en inicio y Atlas Commerce.
- Se comprobaron navegación repetida, foco, menú, ausencia de JavaScript, movimiento reducido, imágenes, preloader y animaciones existentes.
- `git diff --check`: correcto. El cambio previo del usuario en `yarn.lock` se conservó.

**Rendimiento local**

Medición de escritorio y móvil, tres cargas por tamaño. Es una medición sintética local con Chrome y CPU; no sustituye datos de visitantes reales.

| Ancho | Transferencia | Cambios de diseño (CLS) | Recursos rotos | Resultado |
| --- | --- | --- | --- | --- |
| 1440 px | 134.3 KiB | 0.000 | 0 | 0 FAIL / 0 WARN |
| 390 px | 116.9 KiB | 0.000 | 0 | 0 FAIL / 0 WARN |

**Capturas revisadas**

- [Inicio, escritorio 1440 × 900](home-desktop-1440x900.png).
- [Inicio, móvil 390 × 844](home-mobile-390x844.png).
- [Atlas Commerce, escritorio 1440 × 900](atlas-commerce-desktop-1440x900.png).

Las capturas completas congelan la escena de la cruz en su estado inicial, por lo que su recorrido aparece como una zona amplia vacía. La secuencia al desplazarse se validó con la prueba de la escena, incluyendo su salida antes del contacto y el pie.

**Criterio visual y límites**

Portfolio de servicios de diseño y desarrollo. Se conservan la paleta gris y tinta, Instrument Sans, las ilustraciones de los proyectos y las escenas existentes. No hubo un nuevo sorteo de paleta o composición ni se añadieron fotografías, identidades, cifras, testimonios o datos supuestos. La voz sigue siendo breve y en español, con el correo como contacto principal.

El verificador adicional exige una estructura propia (`.wrap`), alturas de una o dos pantallas por sección, fotografías o componentes de su kit, una escala de títulos rígida y sus propios efectos reconocibles. Esas exigencias implican un rediseño más amplio que el refinamiento realizado. También clasifica la esfera decorativa como una sección independiente y no reconoce bien algunos títulos en español. Se conserva el resultado íntegro a continuación, sin presentarlo como una auditoría aprobada.

Pendiente de datos del titular: las redes sociales apuntan a las páginas generales de cada plataforma, y no se configuraron un dominio canónico ni una imagen social. No se verificaron Firefox, Safari ni dispositivos físicos. No se publicó, hizo commit ni push.

**Criterios abiertos del verificador de plantillas**

| Criterio | Elemento | Observación del verificador |
| --- | --- | --- |
| `pinned` | section.contact-section.contact-section--with-intro > div.home-cross-track > div.home-cross-stage "DISEÑO Y CÓDIGO CON INTENCIÓN. EXPERIENC" | held on screen for 2 screens of scroll (position: sticky) while the page moves on |
| `no-visual` | section#hero "DISEÑO Y CÓDIGO CON INTENCIÓN." | no picture, effect or mock in this section; a feature section needs a visual |
| `no-visual` | section#statement "Declaración" | no picture, effect or mock in this section; a feature section needs a visual |
| `no-visual` | section#about "Diseño sistemas visuales y los convierto" | no picture, effect or mock in this section; a feature section needs a visual |
| `no-visual` | section#stack "Tecnologías con las que construyo" | no picture, effect or mock in this section; a feature section needs a visual |
| `no-visual` | section#capabilities "Capacidades" | no picture, effect or mock in this section; a feature section needs a visual |
| `text-only` | section.contact-section.contact-section--with-intro "¿TIENES UNA IDEA? HAGÁMOSLA REAL." | the closing section is only text: no picture, icon, mock or effect in it |
| `cta` | section#hero | the hero has no button (the nav's does not count) |
| `cta` | section.contact-section.contact-section--with-intro "¿TIENES UNA IDEA? HAGÁMOSLA REAL." | the last section before the footer ends with no button |
| `copy-headings` | h2#stack-title "Tecnologías con las que construyo" | "Tecnologías con las que construyo" names no product, part, place or section (17 headings like it; at most one brand line per page) (and 16 more like it: "Astro", "TypeScript", "React", "GSAP", ...) |
| `heading-scale` | div.home-frame > ol.capabilities-section__list > li:nth-of-type(1) > h3 "Dirección creativa" | an h3 at 80.6px, as large as the smallest h2 (80.6px) or larger (and 2 more like it: "Diseño de producto", "Desarrollo frontend") |
| `heading-scale` | h2#contact-title "¿TIENES UNA IDEA? HAGÁMOSLA REAL." | h2 headings in 4 sizes, 80.6px ("Tecnologías con las que ") to 126.7px (x1.57) |
| `section-gaps` | section#capabilities / section.contact-section.contact-section--with-intro | 1015px between these sections (never on one screen), +263% against the median 280px |
| `effect-kind` | (the page) | a service page (--type) moves with the scroll: scroll libraries or timelines (Lenis, ScrollTrigger, ScrollSmoother): effects fit tech, gaming and software pages and a product with a technical subject, never a place, shop or service page (house rule) |
| `moment-none` | (the page) | a service page (--type) deals no moment: every kind carries one, two on a long page (moments.md) |
| `section-height` | section#projects "Proyectos seleccionados033 proyectosVer " | the section is 4126px tall (4.6 screens), 2326px over two screens (1800px): every section after the hero is one screen or two, 2px either way (SR-2) |
| `section-height` | section#stack "Tecnologías con las que construyoAstroFr" | the section is 1142px tall (1.3 screens), 242px over one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2) |
| `section-height` | section#about "PerfilDiseño sistemas visuales y los con" | the section is 765px tall (0.9 screens), 135px short of one screen (900px): every section after the hero is one screen or two, 2px either way (and 3 more like it: "Diseño + desarrollo digi", "CapacidadesCapacidades01", "DeclaraciónCreo experien") (SR-2) |
| `section-height` | footer.site-footer "Diseño + desarrollo digital¿Construimosa" | the section starts at 13178px, 322px above the screen grid (15 x 900px): sections start on whole screens (SR-2) |
| `section-height` | section#capabilities "CapacidadesCapacidades01Dirección creati" | the section starts at 7815px, 285px above the screen grid (9 x 900px): sections start on whole screens (SR-2) |
| `section-air` | section#capabilities > div.home-frame > ol.capabilities-section__list "01Dirección creativaConceptos visuales q" | a top border across 100% of the container, between the section's content: sections and their parts are told apart by air and ground, not lines (SR-3) |
| `one-section` | section#capabilities "CapacidadesCapacidades01Dirección creati" | the screen at scroll 7200px (stride 8) shows 285px of section 6 beside section 5: a screen shows one section (another may peek 8px, 24px WARN) (SR-4) |
| `one-section` | section#stack "Tecnologías con las que construyoAstroFr" | the screen at scroll 1800px (stride 2) shows 153px of section 4 and the content of 2 sections, over 24px each beside section 3: a screen shows one section (another may peek 8px, 24px WARN) (SR-4) |
| `one-section` | main#main-content > div.home-orb-stage | a <div> sits directly in <main>: every part of <main> is a <section> (SR-4) |
| `container-edges` | header.site-header "ALEX RIVERA.ProyectosPerfilContactoDispo" | the nav's content runs 56px from the left and 56px from the right (read from its outermost blocks: no .wrap): the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6) |
| `container-edges` | section#hero "Portfolio 2026Diseñoy códigocon intenció" | the content of section 1 runs 56px from the left and 56px from the right (read from its outermost blocks: no .wrap): the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6) |
| `container-edges` | section#statement "DeclaraciónCreo experiencias digitales n" | the content of section 2 runs 56px from the left and 56px from the right (read from its outermost blocks: no .wrap): the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (and 5 more like it: "PerfilDiseño sistemas vi", "Tecnologías con las que ", "Proyectos seleccionados0") (SR-6) |
| `container-edges` | p.sr-only "Contenido listo" | a <p> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6) |
| `container-edges` | a.skip-link "Saltar al contenido" | a <a> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6) |
| `container-edges` | section#about > div.home-frame.about-section__grid > div.about-section__intro > p.section-label "Perfil" | 4 text blocks start on a left line at x 94, 38px from the container's left: text starts on the container's left, or on one split line (x 619, 732, 845) (also "Perfil", "Capacidades", "Capacidades") (SR-6) |
| `split-pair` | section#about > div.home-frame.about-section__grid "PerfilDiseño sistemas visuales y los con" | the two columns of the split start 72px apart at the top: a split's columns are top-aligned, 8px either way (SR-8) |
| `split-pair` | footer.site-footer > div.site-footer__inner > div.site-footer__top "Diseño + desarrollo digital¿Construimosa" | the split's columns are off the page's one pair of lines: its right column starts at x 826, the first split's at 845; its right column starts at x 826, on none of the split lines 619 (k=5), 732 (k=6), 845 (k=7) (SR-8) |
| `hero-fill` | section#hero "DISEÑO Y CÓDIGO CON INTENCIÓN." | the next section shows on the first screen: it starts at 100px on a 844px screen (the hero ends at 920px) |
| `cta` | main#main-content > div.home-orb-stage | the hero has no button (the nav's does not count) |
| `heading-scale` | h2#about-title "Diseño sistemas visuales y los convierto" | an h2 at 50.7px, as large as the h1 (43.7px) or larger (and 2 more like it: "Tecnologías con las que ", "Proyectos seleccionados") |
| `heading-scale` | a.project-card__link > div.project-card__content > div.project-card__heading > h3 "Atlas Commerce" | an h3 at 46.8px, as large as the smallest h2 (35.5px) or larger (and 2 more like it: "Mono Culture", "Nexo Finance") |
| `heading-scale` | h2#projects-title "Proyectos seleccionados" | h2 headings in 4 sizes, 35.5px ("¿TIENES UNA IDEA? HAGÁMO") to 58.5px (x1.65) |
| `off-grid` | section#capabilities > div.home-frame > p.section-label > span "CAPACIDADES" | left edge at 54.5px, 13.5px off a common edge of its section at 68px (12 elements, like h3) |
| `section-tile` | section#statement "Declaración" | the section is 591px tall (0.70 screens at 390x844), shorter than the screen: its tile (the screen from its top) shows 591px of it and 253px of the next section, its heading "Diseño sistemas visuales y los" on screen |
| `empty-area` | main#main-content > div.home-orb-stage | 53% of the section is empty: 224px above its first content, 224px under its last (canvas.gradient-sphere__waves), in its 844px of rows (WARN over 35%, FAIL over 50%) |
| `empty-area` | section#hero "DISEÑO Y CÓDIGO CON INTENCIÓN." | 56% of the section is empty: 320px of empty rows between its content, 15% beside content that covers under half the container, in its 768px of rows (WARN over 35%, FAIL over 50%) |
| `collide` | div.home-orb-stage > div.hero-section__orbit > div.gradient-sphere > canvas.gradient-sphere__waves | the words "CREATIVE DEVELOPER" and the picture div.gradient-sphere > canvas.gradient-sphere__waves of another section lie in one place: the picture runs out of its section, which is shorter than what it holds |
| `container` | page | no .wrap |

**Avisos conservados del verificador**

Se mantienen por los mismos límites de alcance y reconocimiento descritos arriba: escena animada existente, composición editorial, copy en español, marcas originales y textos de las galerías. Los avisos de metadatos se relacionan con la imagen social y el dominio pendientes.

| Criterio | Elemento | Aviso |
| --- | --- | --- |
| `cut-text` | section.contact-section.contact-section--with-intro > div.home-cross-track > div.home-cross-stage > p.home-cross-line "DISEÑO Y CÓDIGO CON INTENCIÓN. EXPERIENC" | cut 340px by the right edge of the screen (inside a held section or scroll scene, whose motion --quick does not check) |
| `cta` | section#capabilities "Capacidades" | a section over 1.5 screens long with no link or button in it |
| `copy-buttons` | div.site-footer__inner > div.site-footer__top > div.site-footer__invitation > a.site-footer__contact "HABLEMOS DE TU PROYECTO ↗" | "HABLEMOS DE TU PROYECTO ↗" does not start with a verb (book, buy, try, start, get, see...) |
| `copy-actions` | (the page) | the main action "Escríbeme" does not read word for word the same in the nav or hero and the closing section |
| `tilt` | section.contact-section.contact-section--with-intro > div.home-cross-track > div.home-cross-stage > div.home-cross-mark | rotated 10.3° (inside a held section or scroll scene, whose motion --quick does not check) |
| `section-gaps` | section#statement / section#about | 379px between these sections, +35% against the median 280px |
| `proximity` | section#stack > div.home-frame > ul.tech-wall-section__grid "Astro FRAMEWORK" | the rows sit 0px apart, about as close as a picture to its own caption (91px): a caption reads with the row below |
| `link-styles` | section#about > div.home-frame.about-section__grid > div.about-section__intro > a.text-link.about-section__link "Escríbeme →" | text links in 3 looks: no line, bold (3, like "EXPLORAR ↓"); underline, bold (1, like "Escríbeme →"); underline, regular (1, like "hello@alexrivera.dev") |
| `orphan` | section#stack > div.home-frame > ul.tech-wall-section__grid > li.tech-wall-section__cell:nth-of-type(3) "React UI" | its last line holds only "UI" (and 1 more like it: "Sanity CMS") |
| `copy-length` | h2#about-title "Diseño sistemas visuales y los convierto" | a section heading of 9 words on 4 lines at 86.4px: a paragraph set in display type |
| `one-screen` | section#about "Diseño sistemas visuales y los convierto" | 1 section is shorter than the screen, so the next one's heading or picture shows with it: "Diseño sistemas visuales y los convierto" is 765px of the 900px under the nav, and "Tecnologías con las que constr" shows below it |
| `empty-area` | section#hero "DISEÑO Y CÓDIGO CON INTENCIÓN." | 47% of the section is empty: 48px above its first content, 96px of empty rows between its content, 32px under its last (a.hero-section__scroll), 26% beside content that covers under half the container, in its 824px of rows (WARN over 35%, FAIL over 50%) |
| `share-meta` | head | the head lacks og:image, twitter:card, an icon: a shared link shows no picture or title of its own |
| `section-air` | section#statement "DeclaraciónCreo experiencias digitales n" | the content fills 41.2% of the section's height (364 of 882px): 55% or more (40% WARN) (SR-3) |
| `cut-text` | a.project-card__link > div.project-card__content > div.project-card__heading > h3 "Mono Culture" | sits across the edge of a panel behind it |
| `section-gaps` | main#main-content > div.home-orb-stage / section#hero | the sections overlap by 573px |
| `photo-set` | a.project-card__link > div.project-card__media.project-card__media--cinematic > div.project-card__artwork > img "cover.D8eKEs35_Z1IxUQD.webp" | 3 photographs in more than one look: warm and cool photographs mixed (b* -10 to +6); the odd one out is cover.D8eKEs35_Z1IxUQD.webp |
| `visual-caption` | section#hero > div.home-frame.hero-section__grid > p.hero-section__role "CREATIVE DEVELOPER" | a muted 11px line of 1 row sits 22px under the canvas: it reads as a caption: "CREATIVE DEVELOPER"; no caption or description under any image, render or visual (house rule) |
| `copy-numbered` | (the copy) | 6 step numbers |

Exenciones: ninguna. No se ocultaron elementos ni se alteraron los archivos de la guía para obtener un resultado distinto.

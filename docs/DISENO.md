# NEXUS — Sistema visual

Guía para cada pantalla nueva. Los valores salen del código: los colores están en `apps/web/src/components/shared/dark-theme.ts` (`dark`) y las piezas reutilizables en `apps/web/src/components/shared/`. Si una pantalla necesita algo que no está acá, primero se agrega acá (y a `dark-theme.ts` si es un color), después se usa.

El tema es oscuro y neutro en todas las pantallas, salvo el dashboard de la partida, que conserva su foto de fondo.

## 1. Colores

| Uso | Color | En el código |
| --- | --- | --- |
| Fondo de página | degradé `#121A24` → `#1A2430` | `dark.page` |
| Barra superior | `#121A24` al 95 %, borde `#2F3D4C` | `dark.bar` |
| Tarjeta | `#202B38`, borde `#2F3D4C`, radio 16 px | `dark.card` |
| Campo (input, select, textarea) | fondo `#121A24`, borde `#2F3D4C`; al enfocar, borde `#38BDF8` | — |
| Fondo al pasar el mouse | `#263344` | — |
| Superficie apagada (botón deshabilitado, etiqueta neutra) | `#2A3441` | `dark.quiet` |
| Borde y líneas divisorias | `#2F3D4C` | — |
| Texto principal | `#E6EDF3` | — |
| Texto suave (párrafos) | `#C2CDD8` | `dark.soft` |
| Texto secundario (ayudas, datos chicos) | `#9FB0C2` | `dark.muted` |
| Placeholder | `#5B6B7D` | — |
| Celeste (acción principal) | `#38BDF8`; al pasar el mouse, `#7DD3FC` | `dark.primary` |
| Celeste para texto y enlaces | `#7DD3FC` | — |
| Texto sobre celeste | `#0B1620` | — |
| Foco del teclado | contorno `#7DD3FC`, separado 2 px | `dark.focus` |

**Estados** (etiquetas, avisos y resultados):

| Estado | Fondo | Texto | Borde | En el código |
| --- | --- | --- | --- | --- |
| Verde (activa, cumplida, listo) | `#153328` | `#6EE7A8` | `#1F6B49` | `dark.status.active` |
| Naranja (borrador, pendiente, falta) | `#3A2A17` | `#FDBA74` | `#7A4A16` | `dark.status.draft` |
| Gris (completada, deshabilitada) | `#2A3441` | `#C2CDD8` | `#3A4756` | `dark.status.completed` |
| Rojo (peligro, error, no cumplida) | rose al 10 % (`#3A1F26`) | `#F4A3A3` | rose al 30–50 % | — |

Contraste (WCAG): texto `#E6EDF3` sobre `#202B38` 12,1:1; secundario `#9FB0C2` sobre `#202B38` 6,5:1; texto de botón `#0B1620` sobre `#38BDF8` 8,5:1. Un color nuevo tiene que llegar al menos a 4,5:1 para texto chico.

## 2. Espaciado

Múltiplos de 4 px, con preferencia por los de 8 px:

- **4 px:** separación mínima (ícono y texto, filas de una lista densa).
- **8 / 12 px:** dentro de una fila o de un grupo de botones.
- **16 px:** relleno de filas compactas y de tarjetas chicas; margen lateral de la página en celular.
- **20 / 24 px:** relleno de tarjetas y recuadros flotantes.
- **32 / 40 px:** entre bloques de una pantalla y entre secciones de la portada.
- **64 px:** arriba y abajo del hero en PC.

Ancho del contenido: 1152 px (`max-w-6xl`), con 16 px a cada lado; en la portada, 1344 px (`max-w-[84rem]`) desde 1600 px de ancho. Los párrafos largos, hasta ~36 rem para que se lean cómodos.

## 3. Radios

- **8 px:** opciones de un menú, chips internos.
- **12 px:** botones y campos (`rounded-xl`).
- **16 px:** tarjetas, filas compactas, recuadros flotantes (`rounded-2xl`).
- **24 px:** contenedores grandes de una sección (`rounded-3xl`).
- **Completo:** etiquetas, interruptores, botones redondos de ícono y los círculos numerados de la portada (56 px, con un halo celeste suave) (`rounded-full`).

## 4. Tipografía

**Geist** (Google Fonts, cargada en `app/layout.tsx` como `--font-geist-sans`; en las clases, `font-sans`). Para números o código, Geist Mono. Tamaños:

| Uso | Tamaño | Peso |
| --- | --- | --- |
| Título de pantalla | 30–36 px | 800 |
| Título de sección | 24–30 px | 800–900 |
| Título de tarjeta o fila | 16–18 px | 700–800 |
| Texto | 16 px, interlineado 28 px | 400 |
| Texto secundario | 14 px | 400–600 |
| Datos chicos, ayudas | 12 px | 400–600 |
| Rótulo en mayúsculas | 11–12 px, espaciado 0,25–0,3 em | 700 |
| Enlaces del menú de la portada | 15 px | 600 |

Los títulos grandes de la portada usan `clamp()` para crecer con el ancho. Ningún texto se corta con "…" si es el nombre principal de algo que hay que reconocer (por ejemplo, el nombre de un KPI en celular); los secundarios sí.

## 5. Botones

| Tipo | Aspecto | Cuándo |
| --- | --- | --- |
| **Principal** | fondo `#38BDF8`, texto `#0B1620` negrita; al pasar el mouse, `#7DD3FC` (`dark.primary`) | La acción principal de la pantalla o del recuadro. Uno solo por vista, si se puede. |
| **Secundario** | borde 2 px `#38BDF8`, texto `#7DD3FC`, fondo transparente (`dark.secondary`) | Acciones alternativas ("Buscar", "Revisar solicitudes"). |
| **Neutro** | borde 2 px `#2F3D4C`, texto `#E6EDF3`; al pasar el mouse, `#263344` | "Atrás", "Cancelar", "Cerrar sesión". |
| **Peligro** | borde 2 px rose al 50 %, texto `#F4A3A3`; al pasar el mouse, rose al 10 % | Rechazar, revocar, quitar, eliminar. Siempre con confirmación. |
| **De ícono** | 40 px, redondo, borde `#2F3D4C` | Volver (←), menú (☰), cerrar. |

Altura mínima de 44 px (`min-h-11`) para que se pueda tocar con el dedo; 48–56 px para el principal de una pantalla. Deshabilitado: opacidad 50 % o fondo `#2A3441` con texto `#9FB0C2`. Mientras se guarda, el texto cambia ("Guardando…", "Ingresando…").

## 6. Etiquetas

Píldoras de 12 px en negrita, con relleno de 10–12 px a los lados y radio completo. **No son botones:** sin borde, sin efecto al pasar el mouse, sin cursor de mano y sin foco del teclado.

- **Estado:** con los colores de la sección 1 ("Activa", "Borrador", "Pendiente", "Cumplida").
- **Informativa:** fondo celeste al 10 % con texto `#7DD3FC` ("Versión piloto", "Nuevo").
- **Neutra:** `#2A3441` con texto `#C2CDD8` ("Heredado", "Deshabilitada").
- **Cantidad:** junto al nombre de una pestaña o sección; naranja cuando hay algo pendiente.

## 7. Menú ⋯ (`RowMenu`)

- Botón de 40 px con el ícono ⋯, a la derecha de la fila; dice para qué es en `aria-label` ("Acciones de Fondos").
- Al tocarlo, una lista flotante de fondo `#202B38`, borde `#2F3D4C`, radio 12 px y sombra.
- Opciones en texto `#E6EDF3` con fondo `#263344` al pasar el mouse; las destructivas al final y en rojo suave.
- Se cierra al elegir, al tocar afuera o con Escape.

## 8. Filas compactas (`CompactRow`)

Para listas de elementos editables (KPIs, metas, reglas, departamentos):

- Una fila por elemento: tarjeta `#202B38` con borde, radio 16 px y relleno de 12–16 px.
- A la vista solo lo esencial: el nombre y, debajo, un dato en chico (unidad, condición, resumen de una línea).
- A la derecha, el interruptor si lo hay (`SaveSwitch`, que guarda al tocarlo) y el ⋯.
- Tocar la fila despliega debajo su formulario principal (Editar), separado por una línea; "Contraer" lo pliega.
- Las acciones del ⋯ abren su propio panel en el mismo lugar (por ejemplo, Eliminar, con su confirmación).
- En celular, si la fila tiene un campo (como el valor inicial de un KPI), el campo baja a una segunda línea a todo el ancho.

## 9. Crear y agregar (`FloatingPanel`)

- "Crear…" y "Agregar…" son un botón (principal, con +) que abre un recuadro flotante sobre la lista, sin empujar nada.
- PC: debajo del botón, alineado a su borde derecho, de 26–34 rem de ancho.
- Celular: a todo el ancho, debajo de la barra superior, con un fondo oscuro detrás.
- Con título y "Cerrar"; también se cierra al tocar afuera o con Escape.
- Junto a un título, en celular, el botón va en su versión chica (`compact`).

## 10. Otras piezas

- **Encabezado de pantalla:** logo claro a la izquierda y el menú del usuario a la derecha (`AppBar`, `PanelBar`); en el área del participante, además, las pestañas en PC y la barra de abajo en celular.
- **Ruta:** botón redondo ← y la ruta en gris, la pantalla actual en blanco (`RouteBar`); en celular, solo el nivel anterior.
- **Pestañas:** la activa con fondo `#38BDF8`; las demás con borde `#2F3D4C`. En celular, se acomodan en más de una fila (`SectionTabs` con `wrap`) o se deslizan, sin cortar ninguna a la mitad.
- **Avisos:** recuadro con el color del estado (naranja para algo pendiente, verde para algo hecho, rojo para un error), texto claro y, si corresponde, un enlace a donde se resuelve.
- **Estado vacío:** recuadro con borde punteado que dice qué falta y qué hacer (`EmptyState`), nunca solo "no hay nada".
- **Líneas entre secciones:** 1 px `#2F3D4C`, del ancho del contenido, desvaneciéndose a los costados.
- **Animaciones:** cortas (200–300 ms); sin animación si el sistema pide reducir movimiento (`motion-reduce`).

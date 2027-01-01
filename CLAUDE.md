# Carta digital — reglas para Claude

El dueño no programa: explicarle todo en español simple y corto.
Hay varias cartas y una sola encendida: `cartas.json` dice cuáles hay y cuál ven los clientes (`encendida`). La "1" es `menu.json`;
las demás, `menu-<id>.json`. Reglas de la lista en `herramientas/editor/cartas.js`; la carta elige cuál mostrar en `carta.js` (`elegirCarta`).
Sacar una carta de la lista no borra su archivo.
El dueño edita `menu.json`, `menu-*.json`, `cartas.json` y `fotos/` seguido desde el celular (editor online): **no tocarlos** sin que lo pida,
y antes de publicar siempre `git fetch rotonda` + rebase sobre `rotonda/main`.

## Publicar (pedido del dueño, obligatorio)

Se publica **solo** cuando el dueño dice "publicá" para esos cambios. Antes de cada publicación:

1. Anotar en la tabla de abajo la versión que está publicada **ahora** (número siguiente, fecha, commit completo
   de `rotonda/main`, qué tenía). Ese commit queda guardado para siempre en la historia de `main`
   (nunca se hace force-push ni se borra historia).
2. Recién después publicar (`git push rotonda <rama>:main`) y comprobar que la carta nueva está en línea.

(Las etiquetas de git no se pueden subir desde las sesiones en la nube: GitHub responde 403. Por eso la tabla.)

## Volver atrás

Cuando el dueño diga "volvé atrás" / "no me gusta, volvé a la de antes":

1. Mostrarle las últimas versiones de la tabla (número, fecha, qué tenía) y esperar su OK.
2. Traer **solo los archivos de diseño** de esa versión, sin perder lo que el dueño cargó después
   (productos, precios, fotos):
   `git checkout <commit> -- carta.js estilos.css index.html herramientas/editor`
   Si se vuelve a la versión 9 o anterior (sin varias cartas), la carta muestra siempre `menu.json`: si la encendida
   es otra, avisarle antes al dueño.
   NO traer `menu.json`, `menu-*.json`, `cartas.json`, `fotos/`, `qr/` ni `qr.config.json`.
3. Commit "vuelta a versión N", publicar, comprobar en línea y avisarle. No borrar historia.

## Versiones publicadas

| Versión | Publicada hasta | Commit | Qué tenía |
|---|---|---|---|
| 1 | 11/12/2026 | `eafbdbe4db2a7d0d5fe1a782eed8a2d02c012679` | Carta antes de las 9 mejoras de diseño del 11/12 (la que le gustaba al dueño). |
| 2 | 12/12/2026 | `84a9d1b123c2fe88cea3a7aba46a8e18321120b7` | Carta con las 9 mejoras de diseño, antes de sumar "Ordenar fotos" al editor (con lo cargado desde el celular hasta el 12/12 18:44). |
| 3 | 17/12/2026 | `6f574280bc2a46ffe73ff8cdaf361187f9fff5b7` | Carta con "Ordenar fotos", antes del arreglo de fotos sin bordes borrosos (fotos alejadas con relleno borroso; con lo cargado desde el celular hasta el 16/12 22:06). |
| 4 | 17/12/2026 | `7959292440746fc7a0df264b3ca371b635c1e8d9` | Carta con las fotos de la lista llenando el recuadro (con zoom, sin borroso); al dueño no le gustó: prefería la lista alejada como la versión 3. |
| 5 | 22/12/2026 | `ee51abafb7e141ca094c34992f9eb29348283c4c` | Carta con la lista de fotos alejada y la foto grande sin bordes borrosos, antes de los 5 arreglos (fotos de a poco, cruz de Mi pedido, número de mesa, volver al pedido, buscador). |
| 6 | 24/12/2026 | `50726c0195ffad25d393081e794313469f56a2c6` | Carta con los 5 arreglos (fotos de a poco, cruz de Mi pedido, número de mesa, volver al pedido, buscador), antes de los avisos del editor (recuperar cambios sin guardar y precios raros). |
| 7 | 27/12/2026 | `f1b90f2367b8ecb6ba8d368c6cd64e56dc8c7637` | Carta con los avisos del editor (recuperar cambios y precios raros), antes de los 12 detalles de uso (opciones con nombre corto, deshacer, "¿ya mandaste este pedido?", flechas de ofertas en la compu, página 404). |
| 8 | 01/01/2027 | `79eaf9c8fab285e587bb47cffb51fe76984d2143` | Carta con los 12 detalles de uso, antes de la forma única de foto (3:2 en toda la carta, 3 tarjetas por fila en la compu) y de sacar el zoom en el celular (con lo cargado desde el celular hasta el 01/01 11:46). |
| 9 | 01/01/2027 | `ccf1a5bd73bd7f4f1eafd1e4f2de0fe80d81dffb` | Carta con fotos parejas 3:2 y sin zoom en el celular, antes de poder tener varias cartas y encender una sola. |
| 10 | 01/01/2027 | `a487aadbdb4eb4fe07f176a23acc00c1a75094cc` | Carta con la función de varias cartas y solo la Carta 1, antes de sumar la Carta 2 (apagada, con lo que se vende en la cafetería). |
| 11 | 01/01/2027 | `b915d3f36233c53a130e201ea054668f015b0b58` | Con la Carta 2 subida y apagada, antes de corregir 5 precios de la Carta 1 (hamburguesas, docena de carne, pizza especial y lomo 15 cm). |

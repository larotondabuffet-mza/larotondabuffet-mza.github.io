// Carta digital: lee la carta encendida (menu.json o la que diga cartas.json) y dibuja la carta (portada, ofertas, categorías y pedido).
// No hace falta tocar este archivo para cambiar productos, precios u ofertas: eso se hace con el editor.
// Escrito sin funciones modernas de JavaScript para que ande también en celulares viejos.
(function () {
  "use strict";

  // Sin zoom: el iPhone no respeta "user-scalable=no" del index.html, así que se frena acá.
  function sinZoom(e) { e.preventDefault(); }
  document.addEventListener("gesturestart", sinZoom);
  document.addEventListener("gesturechange", sinZoom);
  document.addEventListener("gestureend", sinZoom);
  document.addEventListener("touchmove", function (e) {
    if (e.touches.length > 1 && e.cancelable) e.preventDefault();
  }, { passive: false });

  var DIAS = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
  var ORDEN_DIAS = ["lun", "mar", "mie", "jue", "vie", "sab", "dom"];
  var DIAS_CORTOS = { lun: "Lun", mar: "Mar", mie: "Mié", jue: "Jue", vie: "Vie", sab: "Sáb", dom: "Dom" };
  var DIAS_PLURAL = { lun: "lunes", mar: "martes", mie: "miércoles", jue: "jueves", vie: "viernes", sab: "sábados", dom: "domingos" };
  var DIAS_NOMBRE = { lun: "lunes", mar: "martes", mie: "miércoles", jue: "jueves", vie: "viernes", sab: "sábado", dom: "domingo" };
  var HORAS_PEDIDO = 12; // el pedido armado se borra solo después de este tiempo

  function $(id) { return document.getElementById(id); }
  var carta = $("carta");
  var pildoras = $("pildoras");
  var nav = $("nav");
  var pie = $("pie");
  var hoja = $("hoja");
  var hojaCaja = $("hoja-caja");
  var barraPedido = $("barra-pedido");
  var botonPedido = $("ver-pedido");
  var avisoFlotante = $("aviso-flotante");
  var buscador = $("buscador");
  var campoBuscar = $("buscar");

  // El nombre del local aparece enseguida, sin esperar al menú (sale del título de la página).
  $("nombre-negocio").textContent = document.title.replace(/ · Carta$/, "");

  var datos = null;
  var negocio = {};
  var categorias = []; // categorías visibles, cada una con sus productos
  var ofertas = []; // ofertas de ahora (o de más tarde hoy) y productos rebajados
  var extras = []; // lo que se carga en el editor para "¿Le sumás algo?" (solo aparece ahí)
  var items = {}; // todo lo que se puede abrir o pedir, por id
  var pedido = []; // [{ id, variante, cantidad }]
  var formulario = { nombre: "", modo: "", mesa: "", direccion: "", aclaraciones: "" }; // modo: "local" | "retiro" | "envio" (lo elige el cliente)
  var MODOS = { local: "Para comer acá", retiro: "Para retirar", envio: "Envío a domicilio" };
  var enviado = false; // ya se abrió WhatsApp con este pedido (para no mandarlo dos veces)
  var seleccion = { id: null, variante: 0, cantidad: 1 };
  var claveGuardado = "carta-pedido";
  var hojaAbierta = null; // "detalle" | "pedido" | "mozo"
  var ultimoFoco = null;
  var observador = null;
  var firmaOfertas = "";

  // ---------- Íconos ----------

  function svg(trazo) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + trazo + "</svg>";
  }
  var LINEA = ' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  var ICONO = {
    mas: svg('<path d="M12 5v14M5 12h14"' + LINEA + ' stroke-width="2.6"/>'),
    menos: svg('<path d="M5 12h14"' + LINEA + ' stroke-width="2.6"/>'),
    tacho: svg('<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"' + LINEA + "/>"),
    cerrar: svg('<path d="M6 6l12 12M18 6 6 18"' + LINEA + ' stroke-width="2.4"/>'),
    izquierda: svg('<path d="M15 5l-7 7 7 7"' + LINEA + ' stroke-width="2.6"/>'),
    derecha: svg('<path d="M9 5l7 7-7 7"' + LINEA + ' stroke-width="2.6"/>'),
    reloj: svg('<circle cx="12" cy="12" r="8.5"' + LINEA + '/><path d="M12 7.5V12l3 2"' + LINEA + "/>"),
    ubicacion: svg('<path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"' + LINEA + '/><circle cx="12" cy="10" r="2.3" fill="currentColor"/>'),
    tarjeta: svg('<rect x="3" y="5.5" width="18" height="13" rx="2.5"' + LINEA + '/><path d="M3 10h18"' + LINEA + "/>"),
    compartir: svg('<circle cx="18" cy="5.5" r="2.5"' + LINEA + '/><circle cx="6" cy="12" r="2.5"' + LINEA + '/><circle cx="18" cy="18.5" r="2.5"' + LINEA + '/><path d="m8.3 10.8 7.4-4.1M8.3 13.2l7.4 4.1"' + LINEA + "/>"),
    instagram: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="5"' + LINEA + '/><circle cx="12" cy="12" r="4"' + LINEA + '/><circle cx="17.2" cy="6.8" r="1.2" fill="currentColor"/>'),
    whatsapp: svg('<path d="M12 3.2a8.8 8.8 0 0 0-7.6 13.2L3.2 20.8l4.5-1.2A8.8 8.8 0 1 0 12 3.2z"' + LINEA + ' stroke-width="1.9"/><path d="M9 8.2c.2-.4.4-.5.7-.5h.5c.2 0 .4 0 .6.5l.8 1.8c.1.2.1.4 0 .6l-.5.7c-.1.2-.1.4 0 .6.6 1 1.4 1.8 2.5 2.4.2.1.4.1.6-.1l.6-.7c.2-.2.4-.2.6-.1l1.8.8c.3.1.4.3.4.5 0 .6-.3 1.4-1 1.7-.6.3-1.6.4-3.6-.6-2-1-3.4-2.9-3.8-3.6-.4-.7-.8-1.7-.6-2.6.1-.5.3-.9.4-1z" fill="currentColor"/>'),
    bolsa: svg('<path d="M5.5 8h13l-1.1 12H6.6L5.5 8z"' + LINEA + '/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"' + LINEA + "/>"),
    estrella: svg('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/>')
  };

  // ---------- Utilidades ----------

  function esc(texto) {
    return String(texto == null ? "" : texto)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function hayPrecio(n) {
    return n !== null && n !== undefined && n !== "" && isFinite(Number(n));
  }

  // Cómo se acomodó la foto en el editor (zoom y posición). null = como venga (centrada).
  function ajusteDe(a) {
    if (!a || typeof a !== "object") return null;
    var r = Number(a.proporcion);
    if (!(r > 0.05 && r < 20)) return null;
    function entre(v, min, max, porDefecto) {
      v = Number(v);
      return isFinite(v) ? Math.min(max, Math.max(min, v)) : porDefecto;
    }
    return { zoom: entre(a.zoom, 0.1, 5, 1), x: entre(a.x, 0, 100, 50), y: entre(a.y, 0, 100, 50), proporcion: r, nuevo: Number(a.forma) === FORMA_FOTO };
  }

  // Una sola forma de foto para toda la carta: 3:2 apaisada (ofertas, productos y sugerencias; en estilos.css, aspect-ratio 3 / 2).
  // Apaisada: llena el recuadro. Parada o cuadrada: se ve entera, con los costados fundidos, así no se corta el vaso o la botella.
  // El editor hace la misma cuenta (zoomEntera y ajusteUnico en editor.js).
  var FORMA_FOTO = 1.5;
  var formaReal = {}; // foto -> ancho / alto, para las que no se acomodaron en el editor (se sabe al cargar)

  function zoomEntera(r) { return r < 1.2 ? r / FORMA_FOTO : 1; }

  // Ajustes de antes de la forma única (sin "forma"): los alejados pasan a "entera"; los acercados quedan igual.
  function ajusteUnico(aj) {
    var minimo = zoomEntera(aj.proporcion);
    var zoom = aj.nuevo ? Math.max(minimo, aj.zoom) : aj.zoom < 1 ? minimo : aj.zoom;
    return { zoom: zoom, x: aj.x, y: aj.y, proporcion: aj.proporcion };
  }

  function ajusteSolo(r) { return { zoom: zoomEntera(r), x: 50, y: 50, proporcion: r, nuevo: true }; }

  // Las fotos aparecen suave cuando terminan de cargar (en vez de dibujarse de a pedazos).
  // Las que ya cargaron una vez (al buscar, al abrir un producto) salen enteras al instante, sin parpadear.
  var fotosListas = {};
  document.addEventListener("load", function (e) {
    var img = e.target;
    if (!img || img.tagName !== "IMG" || !img.classList.contains("suave")) return;
    var src = img.getAttribute("src");
    fotosListas[src] = true;
    img.classList.add("lista");
    if (img.parentNode.classList.contains("entera")) {
      cadaUno(img.parentNode.querySelectorAll(".costado"), function (c) { c.style.backgroundImage = 'url("' + encodeURI(src) + '")'; });
    }
    if (!img.hasAttribute("data-medir") || !img.naturalHeight) return;
    // Foto sin acomodar: recién ahora se sabe su forma. Si es parada, se cambia por la versión "entera".
    img.removeAttribute("data-medir");
    formaReal[src] = img.naturalWidth / img.naturalHeight;
    if (formaReal[src] >= 1.2) return;
    var atributos = 'alt="' + esc(img.getAttribute("alt") || "") + '" decoding="async"';
    img.insertAdjacentHTML("afterend", fotoAjustada(src, null, atributos, false, false, true));
    img.parentNode.removeChild(img);
  }, true);

  // Foto acomodada: la cuenta del tamaño y la posición la hace estilos.css (.encuadre).
  // Si la foto quedó más chica que el recuadro, atrás va la misma foto borrosa de relleno (portada y logo).
  // unica = true: foto de un producto u oferta, siempre en la forma única (ver FORMA_FOTO).
  // En la foto grande del detalle (detalle = true) nunca hay relleno borroso: la foto llena su recuadro
  // (zoom mínimo 1) y el recuadro toma la forma de la foto (ver proporcionDetalle), así se ve entera.
  // diferida = true: la foto se baja recién cuando el cliente se está por acercar (ver "Fotos de a poco").
  function fotoAjustada(src, aj, atributos, detalle, diferida, unica) {
    var clase = fotosListas[src] ? "suave lista" : "suave";
    var origen = (diferida && !fotosListas[src] ? 'data-src="' : 'src="') + esc(src) + '" ';
    if (!aj && (unica || detalle) && formaReal[src]) aj = ajusteSolo(formaReal[src]);
    var img = '<img class="' + clase + '" ' + origen + atributos + (!aj && unica ? ' data-medir="1"' : "") + ' onerror="this.style.display=\'none\'">';
    if (!aj) return img;
    if (unica) aj = ajusteUnico(aj);
    var zoom = detalle ? Math.max(1, aj.zoom) : aj.zoom;
    var estilo = "--r:" + aj.proporcion + ";--z:" + zoom + ";--x:" + aj.x / 100 + ";--y:" + aj.y / 100;
    return '<span class="encuadre' + (unica && zoom < 1 ? " entera" : "") + '" style="' + estilo + '">' +
      (zoom >= 1 ? "" : unica ? '<i class="costado"></i><i class="costado derecha"></i>'
        : '<img class="relleno ' + clase + '" ' + origen + 'alt="" aria-hidden="true" onerror="this.style.display=\'none\'">') +
      img + "</span>";
  }

  // ---------- Fotos de a poco ----------
  // Si se piden todas juntas, con mala señal compiten entre sí y la primera foto tarda muchísimo.
  // Se baja lo que está a la vista y una pantalla más; el resto, a medida que el cliente baja.
  var vigiaFotos = null;

  function bajarFotos(tarjeta) {
    if (!tarjeta) return;
    cadaUno(tarjeta.querySelectorAll("img[data-src]"), function (img) {
      img.setAttribute("src", img.getAttribute("data-src"));
      img.removeAttribute("data-src");
    });
  }

  function vigilarFotos() {
    if (vigiaFotos) vigiaFotos.disconnect();
    var tarjetas = carta.querySelectorAll(".prod, .oferta");
    if (!("IntersectionObserver" in window)) { cadaUno(tarjetas, bajarFotos); return; }
    vigiaFotos = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        vigiaFotos.unobserve(en.target);
        bajarFotos(en.target);
        // En la fila de ofertas, también la que sigue: así ya está lista cuando la deslizan.
        if (en.target.classList.contains("oferta")) bajarFotos(en.target.nextElementSibling);
      });
    }, { rootMargin: "100% 0px" });
    // Primero la foto de la primera oferta, sola; las demás arrancan cuando esa llegó
    // (o si el cliente ya está bajando, o a los 8 segundos si algo la traba).
    var vigia = vigiaFotos;
    var empezo = false;
    function empezar() {
      if (empezo) return;
      empezo = true;
      window.removeEventListener("scroll", empezar);
      if (vigia === vigiaFotos) cadaUno(tarjetas, function (t) { vigia.observe(t); });
    }
    var primera = carta.querySelector(".oferta img[src]:not(.relleno)");
    if (!primera || primera.complete) { empezar(); return; }
    primera.addEventListener("load", empezar);
    primera.addEventListener("error", empezar);
    window.addEventListener("scroll", empezar, { passive: true });
    setTimeout(empezar, 8000);
  }

  // 15000 -> "15.000"
  function miles(n) {
    return String(Math.abs(Math.round(Number(n)))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  // Para textos (WhatsApp, avisos): "$ 15.000"
  function pesos(n) {
    return hayPrecio(n) ? "$ " + miles(n) : "";
  }

  // Para la carta: el signo $ va más chico, así la vista se queda en el número.
  function precioHTML(n) {
    return '<span class="signo">$</span>' + miles(n);
  }

  function descuento(precio, antes) {
    if (!hayPrecio(precio) || !hayPrecio(antes) || Number(antes) <= Number(precio)) return 0;
    return Math.round((1 - Number(precio) / Number(antes)) * 100);
  }

  // "2026-10-29" -> "29/10/2026" (sin pasar por Date para que no cambie el día por la zona horaria)
  function fecha(texto) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(texto || ""));
    return m ? m[3] + "/" + m[2] + "/" + m[1] : String(texto || "");
  }

  function fechaCorta(texto) {
    var m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(texto || ""));
    return m ? Number(m[2]) + "/" + Number(m[1]) : "";
  }

  function normalizar(texto) {
    var t = String(texto || "");
    if (t.normalize) t = t.normalize("NFD").replace(/[̀-ͯ]/g, "");
    return t.toLowerCase();
  }

  // Cómo lo busca la gente: si el nombre del producto (o de su categoría) tiene lo de la izquierda,
  // también aparece al buscar lo de la derecha. Todo sin tildes y en minúscula.
  var TAMBIEN_SE_BUSCA = [
    [/mu[zs]+arell?a|mo[zs]+arell?a/, "muzzarella mozzarella muzarella mozarella musarela muza queso"],
    [/quilmes|brahma|andes|heineken|stella|corona|imperial|patagonia|schneider|budweiser|amstel|cerveza/, "cerveza birra cervecita alcohol"],
    [/coca|sprite|fanta|pepsi|7 ?up|seven|schweppes|paso de los toros|manaos|gaseosa/, "gaseosa coca bebida refresco"],
    [/levite|saborizada|jugo|exprimido/, "jugo agua saborizada bebida"],
    [/lomo|tostado|choripan|hamburguesa|sandwich|sanguche/, "sandwich sanguche sanguchito"],
    [/hamburguesa/, "burger hamburgesa amburguesa"],
    [/milanesa/, "milanga mila"],
    [/pancho/, "hot dog salchicha"],
    [/medialuna/, "factura croissant"],
    [/omelet/, "omelette tortilla huevo"],
    [/torta|cheesecake|brownie|helado|flan|postre/, "postre dulce"],
    [/alfajor|tortita|medialuna/, "dulce merienda"],
    [/licuado/, "batido smoothie"]
  ];

  function sinonimos(texto) {
    return TAMBIEN_SE_BUSCA.filter(function (s) { return s[0].test(texto); })
      .map(function (s) { return s[1]; }).join(" ");
  }

  // ¿"a" y "b" son la misma palabra con hasta "max" letras cambiadas, de más o de menos?
  function seParecen(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return false;
    var fila = [];
    for (var j = 0; j <= b.length; j++) fila[j] = j;
    for (var i = 1; i <= a.length; i++) {
      var diagonal = fila[0];
      fila[0] = i;
      for (j = 1; j <= b.length; j++) {
        var arriba = fila[j];
        fila[j] = Math.min(arriba + 1, fila[j - 1] + 1, diagonal + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
        diagonal = arriba;
      }
    }
    return fila[b.length] <= max;
  }

  // Con errores de tipeo ("hamburgesa", "medialnas"): desde 5 letras, y con la primera bien escrita.
  function coincideParecido(palabra, texto) {
    if (texto.indexOf(palabra) !== -1) return true;
    if (palabra.length < 5) return false;
    return palabrasBusqueda(texto).some(function (t) {
      return t.charAt(0) === palabra.charAt(0) && seParecen(palabra, t, palabra.length > 7 ? 2 : 1);
    });
  }

  // Todo el texto por el que se puede encontrar algo con el buscador.
  function textoBusqueda(it, nombreCategoria) {
    return normalizar([it.nombre, it.descripcion, it.etiqueta, nombreCategoria, it.sinTacc ? "sin tacc celiaco celiaca gluten" : ""]
      .concat(it.variantes.map(function (v) { return v.nombre; }), sinonimos(normalizar(it.nombre)))
      .join(" "));
  }

  // "Lomos" -> "lomo", "empanadas" -> "empanada": así encuentra igual en singular o plural.
  function palabrasBusqueda(texto) {
    return normalizar(texto).replace(/[^a-z0-9ñ]+/g, " ").split(" ").filter(Boolean).map(function (p) {
      return p.length > 3 && p.charAt(p.length - 1) === "s" ? p.slice(0, -1) : p;
    });
  }

  function esSinTacc(texto) {
    return /^sin\s*t\.?a\.?c\.?c\.?$/i.test(String(texto || "").trim());
  }

  function slug(texto) {
    return normalizar(texto).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  // "MORFI - CLUB" -> "MC" ; "Café de la Plaza" -> "CP"
  function iniciales(nombre) {
    var palabras = String(nombre || "").split(/\s+/).filter(function (p) {
      return /[a-z0-9áéíóúñü]/i.test(p) && !/^(de|del|la|el|los|las|y)$/i.test(p);
    });
    return palabras.slice(0, 2).map(function (p) {
      return p.replace(/[^a-z0-9áéíóúñü]/gi, "").charAt(0).toUpperCase();
    }).join("") || "★";
  }

  function cadaUno(lista, fn) {
    Array.prototype.forEach.call(lista, fn);
  }

  // ---------- Hora (las ofertas se prenden y apagan solas) ----------

  // Para ver cómo queda la carta en otro momento: carta/?ahora=2026-11-02T09:30
  // Siempre en hora argentina (UTC-3, sin horario de verano), aunque el celular esté en otra zona.
  function ahora() {
    var m = /[?&]ahora=(\d{4})-(\d{2})-(\d{2})(?:T(\d{1,2}):(\d{2}))?/.exec(location.search);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0));
    var t = new Date();
    return new Date(t.getTime() + (t.getTimezoneOffset() - 180) * 60000);
  }

  function fechaISO(d) {
    function dos(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate());
  }

  function minutos(hhmm) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ""));
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  // "08:00" -> "8 h" ; "11:30" -> "11:30 h"
  function hora(hhmm) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ""));
    if (!m) return "";
    return Number(m[1]) + (m[2] === "00" ? "" : ":" + m[2]) + " h";
  }

  function textoDias(dias) {
    var lista = ORDEN_DIAS.filter(function (d) { return dias.indexOf(d) !== -1; });
    if (!lista.length || lista.length === 7) return "";
    if (lista.length === 1) return "Solo los " + DIAS_PLURAL[lista[0]];
    var pos = lista.map(function (d) { return ORDEN_DIAS.indexOf(d); });
    if (lista.length > 2 && pos[pos.length - 1] - pos[0] === pos.length - 1) {
      return DIAS_CORTOS[lista[0]] + " a " + DIAS_CORTOS[lista[lista.length - 1]];
    }
    return lista.map(function (d) { return DIAS_CORTOS[d]; }).join(", ");
  }

  // ---------- Horario del local (Abierto / Cerrado) ----------
  // negocio.horarios = [{ dias: ["lun", …] (sin días = todos), desde: "07:00", hasta: "23:00" }]
  // Se carga en el editor. Si cierra después de medianoche (ej.: de 20 a 2 h), la madrugada es "la noche de ayer".

  function turnos() {
    return (negocio.horarios || []).filter(function (h) {
      return h && minutos(h.desde) !== null && minutos(h.hasta) !== null && minutos(h.desde) !== minutos(h.hasta);
    });
  }

  function diasDe(h) {
    return h.dias && h.dias.length ? h.dias : ORDEN_DIAS;
  }

  // "07:00" -> "7" ; "07:30" -> "7:30" ; "00:00" (como cierre) -> "24"
  function horaCorta(hhmm, esCierre) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ""));
    if (!m) return "";
    var h = Number(m[1]);
    if (esCierre && h === 0 && m[2] === "00") return "24";
    return h + (m[2] === "00" ? "" : ":" + m[2]);
  }

  function aLas(hhmm, esCierre) {
    var h = horaCorta(hhmm, esCierre);
    if (h === "24") return "a la medianoche";
    return (/^1(:|$)/.test(h) ? "a la " : "a las ") + h + " h";
  }

  // Abierto o cerrado en el momento t. null = no se cargaron días y horas.
  function estadoLocal(t) {
    var lista = turnos();
    if (!lista.length) return null;
    var m = t.getHours() * 60 + t.getMinutes();
    var hoy = DIAS[t.getDay()];
    var ayer = DIAS[(t.getDay() + 6) % 7];
    for (var i = 0; i < lista.length; i++) {
      var h = lista[i];
      var desde = minutos(h.desde);
      var hasta = minutos(h.hasta);
      var nocturno = hasta < desde || hasta === 0;
      var deHoy = diasDe(h).indexOf(hoy) !== -1 && m >= desde && (nocturno || m < hasta);
      var deAnoche = nocturno && hasta > 0 && m < hasta && diasDe(h).indexOf(ayer) !== -1;
      if (deHoy || deAnoche) return { abierto: true, texto: "Cierra " + aLas(h.hasta, true) };
    }
    // Cerrado: ¿cuándo abre?
    var mejor = null;
    for (var d = 0; d <= 7 && !mejor; d++) {
      var dia = DIAS[(t.getDay() + d) % 7];
      lista.forEach(function (h) {
        var desde = minutos(h.desde);
        if (diasDe(h).indexOf(dia) === -1 || (d === 0 && desde <= m)) return;
        if (!mejor || desde < mejor.desde) mejor = { desde: desde, h: h, d: d, dia: dia };
      });
    }
    if (!mejor) return { abierto: false, texto: "" };
    var cuando = mejor.d === 0 ? "hoy" : mejor.d === 1 ? "mañana" : "el " + DIAS_NOMBRE[mejor.dia];
    return { abierto: false, texto: "Abre " + cuando + " " + aLas(mejor.h.desde) };
  }

  function localCerrado() {
    var e = estadoLocal(ahora());
    return !!e && !e.abierto;
  }

  // "Lun a Sáb" ; "Todos los días" ; "Lun, Mié y Vie" ; "Domingo"
  function diasHorario(dias) {
    var lista = ORDEN_DIAS.filter(function (d) { return dias.indexOf(d) !== -1; });
    if (lista.length === 7) return "Todos los días";
    if (lista.length === 1) return DIAS_NOMBRE[lista[0]].charAt(0).toUpperCase() + DIAS_NOMBRE[lista[0]].slice(1);
    var pos = lista.map(function (d) { return ORDEN_DIAS.indexOf(d); });
    if (lista.length > 2 && pos[pos.length - 1] - pos[0] === pos.length - 1) {
      return DIAS_CORTOS[lista[0]] + " a " + DIAS_CORTOS[lista[lista.length - 1]];
    }
    var cortos = lista.map(function (d) { return DIAS_CORTOS[d]; });
    return cortos.slice(0, -1).join(", ") + " y " + cortos[cortos.length - 1];
  }

  // El horario escrito a partir de los días y horas: "Lun a Sáb de 7 a 23 h · Dom de 9 a 13 h"
  function textoHorario() {
    var lista = turnos();
    if (!lista.length) return negocio.horario || "";
    var grupos = [];
    var porDias = {};
    lista.forEach(function (h) {
      var clave = ORDEN_DIAS.filter(function (d) { return diasDe(h).indexOf(d) !== -1; }).join(",");
      if (!porDias[clave]) {
        porDias[clave] = { dias: diasDe(h), rangos: [] };
        grupos.push(porDias[clave]);
      }
      porDias[clave].rangos.push("de " + horaCorta(h.desde) + " a " + horaCorta(h.hasta, true) + " h");
    });
    return grupos.map(function (g) { return diasHorario(g.dias) + " " + g.rangos.join(" y "); }).join(" · ");
  }

  // ¿Se muestra esta oferta ahora? null = no; si no, { vigente, texto }.
  // vigente false = es de más tarde hoy (se ve, pero todavía no se puede pedir).
  function estadoOferta(o, t) {
    if (!o || o.activa === false || !o.titulo) return null;
    var hoy = fechaISO(t);
    if (o.inicio && hoy < o.inicio) return null;
    if (o.fin && hoy > o.fin) return null;
    var m = t.getHours() * 60 + t.getMinutes();
    var desde = minutos(o.desde);
    var hasta = minutos(o.hasta);
    var nocturna = desde !== null && hasta !== null && hasta <= desde; // ej.: de 20 a 2 h
    var dia = DIAS[t.getDay()];
    if (nocturna && m < hasta) dia = DIAS[(t.getDay() + 6) % 7]; // después de medianoche sigue siendo "la noche de ayer"
    var dias = o.dias && o.dias.length ? o.dias : null;
    if (dias && dias.indexOf(dia) === -1) return null;

    var vigente = true;
    var texto = "";
    if (nocturna) {
      if (m >= desde || m < hasta) texto = "Hasta las " + hora(o.hasta);
      else { vigente = false; texto = "Hoy desde las " + hora(o.desde); }
    } else if (desde !== null && m < desde) {
      vigente = false;
      texto = "Hoy desde las " + hora(o.desde);
    } else if (hasta !== null && m >= hasta) {
      return null;
    } else if (hasta !== null) {
      texto = "Hasta las " + hora(o.hasta);
    }
    if (vigente && !texto) {
      if (o.fin === hoy) texto = "Último día";
      else if (o.fin) texto = "Hasta el " + fechaCorta(o.fin);
      else if (dias) texto = textoDias(dias);
    }
    return { vigente: vigente, texto: texto };
  }

  // ---------- Cuál carta se muestra ----------
  // Puede haber varias cartas guardadas, pero los clientes ven solo la encendida (cartas.json, lo cambia el editor).
  // La carta "1" es menu.json; las demás, menu-<id>.json.
  // Con ?carta=<id> el dueño mira una apagada antes de encenderla (botón "Ver" del editor).
  var vistaPrevia = null; // la carta apagada que se está mirando, o null

  function sinSenal() {
    var e = new Error("sin señal");
    e.sinSenal = true;
    throw e;
  }

  function archivoCarta(id) {
    return id === "1" ? "menu.json" : "menu-" + id + ".json";
  }

  // Devuelve el archivo que hay que mostrar.
  function elegirCarta(r) {
    // Sin lista (404) hay una sola carta. Cualquier otro problema no se adivina: mostrar otra carta sería mostrar otros precios.
    if (!r.ok && r.status !== 404) throw new Error("No pudimos traer la carta en este momento (error " + r.status + ").");
    return (r.ok ? r.text() : Promise.resolve("{}")).then(function (texto) {
      var lista;
      try { lista = JSON.parse(texto) || {}; } catch (e) { lista = {}; }
      var cartas = (lista.cartas || []).filter(function (c) { return c && /^[a-z0-9-]{1,40}$/.test(c.id); });
      function buscar(id) { return cartas.filter(function (c) { return c.id === id; })[0]; }
      var encendida = buscar(String(lista.encendida)) ? String(lista.encendida) : "1";
      var pedida = /[?&]carta=([a-z0-9-]+)/.exec(location.search);
      vistaPrevia = (pedida && pedida[1] !== encendida && buscar(pedida[1])) || null;
      return archivoCarta(vistaPrevia ? vistaPrevia.id : encendida);
    });
  }

  // El texto de la carta que toca mostrar. La primera vez usa lo que index.html ya empezó a pedir.
  function traerMenu() {
    var lista = window.cartaLista || fetch("cartas.json", { cache: "no-cache" });
    var primera = window.cartaMenu;
    window.cartaLista = window.cartaMenu = null;
    if (primera) primera.catch(function () { /* se avisa abajo, si hacía falta */ });
    return lista.then(elegirCarta, sinSenal).then(function (archivo) {
      return (archivo === "menu.json" && primera ? primera : fetch(archivo, { cache: "no-cache" })).then(function (r) {
        if (!r.ok) throw new Error("No se encontró " + archivo + " (error " + r.status + ")");
        return r.text();
      }, sinSenal);
    });
  }

  // Cartel de arriba cuando se mira una carta apagada.
  function avisarVistaPrevia() {
    var cartel = $("vista-previa");
    if (!vistaPrevia) {
      if (cartel) cartel.parentNode.removeChild(cartel);
      return;
    }
    if (!cartel) {
      cartel = document.createElement("p");
      cartel.id = "vista-previa";
      cartel.className = "vista-previa";
      document.body.insertBefore(cartel, document.body.firstChild);
    }
    cartel.textContent = "Vista previa de “" + (vistaPrevia.nombre || "otra carta") + "”. Está apagada: los clientes no la ven.";
  }

  // ---------- Carga ----------

  var cargando = false;
  function cargar() {
    if (cargando || datos) return;
    cargando = true;
    // no-cache: el celular siempre pregunta si hay precios nuevos.
    // index.html ya lo empezó a pedir apenas abrió la página (window.cartaMenu); si hay que reintentar, se pide de nuevo.
    traerMenu()
      .then(function (texto) {
        var d;
        try {
          d = JSON.parse(texto);
        } catch (e) {
          throw new Error(explicarErrorJson(e, texto));
        }
        cargando = false;
        textoMenu = texto;
        revisadaEn = Date.now();
        datos = d;
        preparar();
        pedido = leerPedido();
        dibujarTodo();
        if (!vistaPrevia) empezarContador();
        // Si la carta queda abierta, las ofertas se prenden y apagan solas a su hora.
        setInterval(revisarHorario, 60000);
        document.addEventListener("visibilitychange", function () {
          if (!document.hidden) alVolver();
        });
        // Safari y Chrome a veces guardan la página entera y la muestran tal cual al volver.
        window.addEventListener("pageshow", function (ev) {
          if (ev.persisted) alVolver();
        });
      })
      .catch(function (e) {
        cargando = false;
        document.body.className = "";
        // Lo más común en la mesa: poca señal o el celular sin datos. Mensaje claro y un botón para reintentar.
        carta.innerHTML =
          '<div class="aviso-error"><strong>No se pudo cargar la carta.</strong><br>' +
          (e.sinSenal ? "Parece que el celular no tiene internet en este momento. Revisá los datos o el WiFi y probá de nuevo." : esc(e.message)) +
          '<button class="boton-principal boton-reintentar" type="button" data-reintentar="1"><span>Probar de nuevo</span></button>' +
          "</div>";
      });
  }

  // ---------- Precios al día ----------
  // Si el cliente deja la carta abierta y vuelve más tarde (otro día, o después de usar otra app),
  // se fija si se publicaron precios nuevos. Con una ventana abierta no cambia nada, para no molestar.
  var MINUTOS_REVISAR = 10;
  var revisadaEn = 0;
  var textoMenu = "";

  function alVolver() {
    if (enviado && hojaAbierta === "pedido") {
      refrescarPedido();
      hojaCaja.scrollTop = 0;
    }
    revisarHorario();
    revisarPrecios();
  }

  function revisarPrecios() {
    if (!datos || hojaAbierta || Date.now() - revisadaEn < MINUTOS_REVISAR * 60000) return;
    revisadaEn = Date.now();
    traerMenu()
      .then(function (texto) {
        if (!texto || texto === textoMenu || hojaAbierta) return;
        var d = JSON.parse(texto); // si viniera roto, queda la carta que ya estaba
        textoMenu = texto;
        datos = d;
        preparar();
        pedido = leerPedido();
        dibujarTodo();
      })
      .catch(function () { /* sin señal: queda la carta que ya estaba */ });
  }

  // Si vuelve la señal sola, la carta se carga sin tocar nada.
  window.addEventListener("online", function () {
    if (!datos) cargar();
  });

  function explicarErrorJson(e, texto) {
    var msg = String(e.message || e);
    var linea = /line (\d+)/.exec(msg);
    var pos = /position (\d+)/.exec(msg);
    var numLinea = linea ? Number(linea[1]) : pos ? texto.slice(0, Number(pos[1])).split("\n").length : null;
    return "Hay un error de escritura en el archivo de la carta" +
      (numLinea ? " cerca de la línea " + numLinea : "") +
      ". Revisá comas, comillas y llaves. Detalle técnico: " + msg;
  }

  // ---------- Letra de la carta ----------
  // La elige el dueño en el editor (negocio.tipografia). Cambia nombres grandes, precios y títulos;
  // el texto chico sigue en Nunito para que se lea bien. Misma lista en herramientas/editor/editor.js.
  var TIPOGRAFIAS = {
    fredoka: { google: "Fredoka:wght@500;600;700", familia: '"Fredoka", "Arial Rounded MT Bold", system-ui, sans-serif' },
    baloo: { google: "Baloo+2:wght@500;600;700;800", familia: '"Baloo 2", "Arial Rounded MT Bold", system-ui, sans-serif' },
    fraunces: { google: "Fraunces:wght@900", familia: '"Fraunces", Georgia, serif', unaSola: true },
    caprasimo: { google: "Caprasimo", familia: '"Caprasimo", Georgia, serif', unaSola: true },
    shrikhand: { google: "Shrikhand", familia: '"Shrikhand", Georgia, serif', unaSola: true },
    bricolage: { google: "Bricolage+Grotesque:wght@600;700;800", familia: '"Bricolage Grotesque", system-ui, sans-serif' },
    bebas: { google: "Bebas+Neue", familia: '"Bebas Neue", "Arial Narrow", sans-serif', unaSola: true }
  };
  var tipografiaPuesta = "";

  function aplicarTipografia() {
    var clave = TIPOGRAFIAS.hasOwnProperty(negocio.tipografia) ? negocio.tipografia : "fredoka";
    if (clave === tipografiaPuesta) return;
    tipografiaPuesta = clave;
    var t = TIPOGRAFIAS[clave];
    var enlace = document.createElement("link");
    enlace.rel = "stylesheet";
    enlace.href = "https://fonts.googleapis.com/css2?family=" + t.google + "&display=swap";
    document.head.appendChild(enlace);
    var raiz = document.documentElement.style;
    raiz.setProperty("--letra-titulos", t.familia);
    // Letras que vienen en un solo grosor: que el celular no las "engorde" a mano (se ven feas).
    raiz.setProperty("font-synthesis", t.unaSola ? "none" : "");
  }

  // Tamaño de los títulos de categorías ("Cafetería", "Ofertas"…). Lo elige el dueño en el editor
  // (negocio.tamano_titulos). Sin elegir = 25 px (estilos.css). Misma lista en herramientas/editor/editor.js.
  var TAMANOS_TITULOS = { grande: 30, "muy-grande": 35 };

  function aplicarTamanoTitulos() {
    var px = TAMANOS_TITULOS[negocio.tamano_titulos];
    document.documentElement.style.setProperty("--tamano-titulos", px ? px + "px" : "");
  }

  // Si el producto y sus opciones repiten el mismo nombre ("Hamburguesa - Simple" con las opciones
  // "Hamburguesa - Simple" y "Hamburguesa - Doble"), devuelve la parte repetida ("Hamburguesa").
  // Sin esto, al pedir la doble salía "Hamburguesa - Simple (Hamburguesa - Doble)": la cocina no sabía cuál hacer.
  function nombreRepetido(nombre, variantes) {
    var corte = nombre.lastIndexOf(" - ");
    return [nombre, corte > 0 ? nombre.slice(0, corte) : ""].filter(function (base) {
      return base && variantes.length && variantes.every(function (v) {
        return v.nombre.toLowerCase().indexOf(base.toLowerCase() + " - ") === 0 && v.nombre.slice(base.length + 3).trim();
      });
    })[0] || "";
  }

  // Cómo se muestra una opción: "Doble" en vez de "Hamburguesa - Doble".
  function opcionCorta(it, nombreVariante) {
    return it.repetido && nombreVariante ? nombreVariante.slice(it.repetido.length + 3).trim() : nombreVariante;
  }

  // Arma la lista de cosas que se pueden ver y pedir.
  function preparar() {
    negocio = datos.negocio || {};
    aplicarTipografia();
    aplicarTamanoTitulos();
    claveGuardado = "carta-pedido:" + slug(negocio.nombre || "carta") + (vistaPrevia ? ":" + vistaPrevia.id : "");
    items = {};
    var idsCategorias = { ofertas: true };

    function idUnico(base) {
      var id = base;
      var n = 2;
      while (items[id]) id = base + "-" + n++;
      return id;
    }

    categorias = (datos.categorias || []).filter(function (c) {
      return c && c.disponible !== false;
    }).map(function (c, i) {
      var cid = (c.id ? slug(c.id) : slug(c.nombre)) || "categoria-" + (i + 1);
      var base = cid;
      for (var n = 2; idsCategorias[cid]; n++) cid = base + "-" + n;
      idsCategorias[cid] = true;

      var productos = (c.productos || []).filter(function (p) {
        return p && p.nombre && p.disponible !== false;
      }).map(function (p) {
        var it = {
          id: idUnico(cid + "/" + (slug(p.nombre) || "producto")),
          tipo: "producto",
          nombre: p.nombre,
          descripcion: p.descripcion || "",
          foto: p.foto || "",
          ajuste: ajusteDe(p.foto_ajuste),
          emoji: c.emoji || "🍽️",
          precio: hayPrecio(p.precio) ? Number(p.precio) : null,
          antes: hayPrecio(p.precio_anterior) ? Number(p.precio_anterior) : null,
          variantes: (p.variantes || []).filter(function (v) {
            return v && v.nombre && v.disponible !== false && hayPrecio(v.precio);
          }).map(function (v) {
            return { nombre: v.nombre, precio: Number(v.precio), foto: v.foto || "", ajuste: ajusteDe(v.foto_ajuste) };
          }),
          etiqueta: esSinTacc(p.etiqueta) ? "" : p.etiqueta || "", // "Sin TACC" escrito como etiqueta: sale como el sello verde
          sinTacc: !!p.sin_tacc || esSinTacc(p.etiqueta),
          destacado: !!p.destacado,
          categoria: cid,
          vigente: true,
          validez: ""
        };
        it.buscar = textoBusqueda(it, c.nombre);
        it.cargado = it.nombre; // tal cual está en el editor (para el panel de visitas)
        it.repetido = nombreRepetido(it.nombre, it.variantes);
        if (it.repetido) it.nombre = it.repetido;
        items[it.id] = it;
        return it;
      });
      // Los recomendados van primero y en grande.
      productos = productos.filter(function (p) { return p.destacado; })
        .concat(productos.filter(function (p) { return !p.destacado; }));
      return { id: cid, nombre: c.nombre || "Sin nombre", emoji: c.emoji || "", productos: productos };
    }).filter(function (c) {
      return c.productos.length;
    });

    var t = ahora();
    var vigentes = [];
    var masTarde = [];
    (datos.ofertas || []).forEach(function (o) {
      var estado = estadoOferta(o, t);
      if (!estado) return;
      var it = {
        id: idUnico("oferta/" + (slug(o.titulo) || "oferta")),
        tipo: "oferta",
        nombre: o.titulo,
        descripcion: o.descripcion || "",
        foto: o.foto || "",
        ajuste: ajusteDe(o.foto_ajuste),
        emoji: "🔥",
        precio: hayPrecio(o.precio) ? Number(o.precio) : null,
        antes: hayPrecio(o.precio_anterior) ? Number(o.precio_anterior) : null,
        variantes: [],
        etiqueta: o.etiqueta || "",
        destacado: false,
        categoria: "ofertas",
        vigente: estado.vigente,
        validez: estado.texto
      };
      it.buscar = textoBusqueda(it, "ofertas oferta promo");
      items[it.id] = it;
      (estado.vigente ? vigentes : masTarde).push(it);
    });
    // Un producto con "precio antes" también es una oferta.
    var rebajados = [];
    categorias.forEach(function (c) {
      c.productos.forEach(function (p) {
        if (descuento(p.precio, p.antes) > 0) rebajados.push(p);
      });
    });
    ofertas = vigentes.concat(rebajados, masTarde);

    // "¿Le sumás algo?" elegido a mano en el editor. No van en la carta ni en el buscador.
    extras = (datos.sugerencias || []).filter(function (s) {
      return s && s.nombre && s.disponible !== false && hayPrecio(s.precio);
    }).map(function (s) {
      var it = {
        id: idUnico("sugerencia/" + (slug(s.nombre) || "extra")),
        tipo: "sugerencia",
        nombre: s.nombre,
        descripcion: s.descripcion || "",
        foto: s.foto || "",
        ajuste: ajusteDe(s.foto_ajuste),
        emoji: s.emoji || "➕",
        precio: Number(s.precio),
        antes: null,
        variantes: [],
        etiqueta: "",
        destacado: false,
        categoria: "sugerencias",
        vigente: true,
        validez: ""
      };
      items[it.id] = it;
      return it;
    });
    firmaOfertas = calcularFirmaOfertas(t);
  }

  function calcularFirmaOfertas(t) {
    var local = estadoLocal(t);
    return (local ? (local.abierto ? "A" : "C") + local.texto : "") + "#" + (datos.ofertas || []).map(function (o) {
      var e = estadoOferta(o, t);
      return e ? (e.vigente ? "1" : "0") + e.texto : "-";
    }).join("|");
  }

  function revisarHorario() {
    if (!datos || hojaAbierta) return;
    if (calcularFirmaOfertas(ahora()) === firmaOfertas) return;
    preparar();
    pedido = leerPedido();
    dibujarTodo();
  }

  // ---------- Dibujo ----------

  function dibujarTodo() {
    avisarVistaPrevia();
    dibujarPortada();
    dibujarPildoras();
    dibujarCarta();
    dibujarPie();
    actualizarPedido();
  }

  function enlaceMapa() {
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(negocio.direccion || "");
  }

  // WhatsApp necesita el número internacional: "261 264-1587" -> "5492612641587".
  function numeroWhatsApp() {
    var d = String(negocio.whatsapp || "").replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "");
    if (d.length === 10) return "549" + d; // número de Argentina sin el 549 adelante
    if (d.length === 12 && d.indexOf("54") === 0 && d.charAt(2) !== "9") return "549" + d.slice(2);
    return d;
  }

  function enlaceWhatsApp(texto) {
    return "https://wa.me/" + numeroWhatsApp() + (texto ? "?text=" + encodeURIComponent(texto) : "");
  }

  function enlaceInstagram() {
    return "https://instagram.com/" + encodeURIComponent(String(negocio.instagram || "").replace(/^@/, "").trim());
  }

  function dibujarPortada() {
    var nombre = negocio.nombre || "Carta";
    document.title = nombre + " · Carta";
    $("nombre-negocio").textContent = nombre;
    $("subtitulo").textContent = negocio.subtitulo || "";

    var logo = $("logo");
    if (negocio.logo) logo.innerHTML = fotoAjustada(negocio.logo, ajusteDe(negocio.logo_ajuste), 'alt="" width="84" height="84"');
    else logo.textContent = iniciales(nombre);

    var portada = $("portada");
    var foto = $("portada-foto");
    if (negocio.portada) {
      foto.innerHTML = fotoAjustada(negocio.portada, ajusteDe(negocio.portada_ajuste), 'alt="" width="1200" height="600" fetchpriority="high" decoding="async"');
      portada.className = "portada con-foto";
    } else {
      foto.innerHTML = "";
      portada.className = "portada";
    }

    var acciones = ['<button class="portada-boton" type="button" data-compartir="1" aria-label="Compartir la carta">' + ICONO.compartir + "</button>"];
    if (negocio.instagram) {
      acciones.push('<a class="portada-boton" href="' + esc(enlaceInstagram()) + '" target="_blank" rel="noopener" aria-label="Instagram">' + ICONO.instagram + "</a>");
    }
    if (numeroWhatsApp()) {
      acciones.push('<a class="portada-boton" href="' + esc(enlaceWhatsApp("")) + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + ICONO.whatsapp + "</a>");
    }
    $("portada-acciones").innerHTML = acciones.join("");

    var info = [];
    var local = estadoLocal(ahora());
    if (local) {
      info.push('<li><span class="dato">' + ICONO.reloj + '<span><b class="estado-local ' + (local.abierto ? "abierto" : "cerrado") + '">' +
        (local.abierto ? "Abierto" : "Cerrado") + "</b>" + (local.texto ? " · " + esc(local.texto) : "") + "</span></span></li>");
    } else if (negocio.horario) {
      info.push('<li><span class="dato">' + ICONO.reloj + "<span>" + esc(negocio.horario) + "</span></span></li>");
    }
    // Los medios de pago antes que la dirección: en la mesa es lo que más se pregunta.
    if (negocio.pagos) info.push('<li><span class="dato">' + ICONO.tarjeta + "<span>" + esc(negocio.pagos) + "</span></span></li>");
    if (negocio.direccion) {
      info.push('<li><a class="dato" href="' + esc(enlaceMapa()) + '" target="_blank" rel="noopener">' + ICONO.ubicacion + "<span>" + esc(negocio.direccion) + "</span></a></li>");
    }
    var datosNegocio = $("datos-negocio");
    datosNegocio.innerHTML = info.join("");
    datosNegocio.scrollLeft = 0;
    marcarBordes(datosNegocio);
  }

  // Filas que se deslizan de costado: marca de qué lado hay más para esfumar solo ese borde.
  function marcarBordes(fila) {
    if (!fila) return;
    var izq = fila.scrollLeft > 4;
    var der = fila.scrollLeft + fila.clientWidth < fila.scrollWidth - 4;
    if (fila.classList.contains("mas-izq") !== izq) fila.classList.toggle("mas-izq", izq);
    if (fila.classList.contains("mas-der") !== der) fila.classList.toggle("mas-der", der);
  }
  pildoras.addEventListener("scroll", function () { marcarBordes(pildoras); }, { passive: true });
  $("datos-negocio").addEventListener("scroll", function () { marcarBordes($("datos-negocio")); }, { passive: true });
  window.addEventListener("resize", function () {
    marcarBordes(pildoras);
    marcarBordes($("datos-negocio"));
  });

  function dibujarPildoras() {
    var html = "";
    if (ofertas.length) html += '<button class="pildora pildora-ofertas" type="button" data-ir="ofertas">🔥 Ofertas</button>';
    html += categorias.map(function (c) {
      return '<button class="pildora" type="button" data-ir="' + esc(c.id) + '">' +
        (c.emoji ? esc(c.emoji) + " " : "") + esc(c.nombre) + "</button>";
    }).join("");
    pildoras.innerHTML = html;
    pildoras.style.paddingRight = "";
    marcarBordes(pildoras);
  }

  // Foto con el emoji de la categoría debajo: si la foto no carga, queda el emoji.
  function fotoHTML(it, ancho, alto, diferida, alt, detalle) {
    return '<span class="sin-foto" aria-hidden="true">' + esc(it.emoji) + "</span>" +
      (it.foto
        ? fotoAjustada(it.foto, it.ajuste, 'alt="' + esc(alt || "") + '" width="' + ancho + '" height="' + alto + '"' +
          (diferida === false ? ' fetchpriority="high"' : "") + ' decoding="async"', detalle, diferida, !detalle)
        : "");
  }

  // Forma del recuadro de la foto grande del detalle: la de la foto (si se acomodó en el editor o ya cargó),
  // entre cuadrado (1) y 2:1. Una foto apaisada (16:9) se ve entera, sin cortes ni bordes borrosos;
  // una parada queda cuadrada llenando el recuadro. Sin acomodar: 4:3, como siempre.
  function proporcionDetalle(f) {
    var r = (f && f.foto && (f.ajuste ? f.ajuste.proporcion : formaReal[f.foto])) || 4 / 3;
    return Math.round(Math.min(2, Math.max(1, r)) * 10000) / 10000;
  }

  // Foto de una opción (ej.: "Completa"): la suya si tiene, si no la del producto.
  function fotoDeOpcion(it, nombreVariante) {
    for (var i = 0; i < it.variantes.length; i++) {
      var v = it.variantes[i];
      if (v.nombre === nombreVariante && v.foto) return { foto: v.foto, ajuste: v.ajuste, emoji: it.emoji };
    }
    return it;
  }

  function opcionesConFoto(it) {
    return it.variantes.some(function (v) { return !!v.foto; });
  }

  function sellos(it) {
    var pct = descuento(it.precio, it.antes);
    return (it.etiqueta ? '<span class="sello sello-etiqueta">' + esc(it.etiqueta) + "</span>" : "") +
      (pct > 0 ? '<span class="sello sello-descuento">-' + pct + "%</span>" : "");
  }

  function precioBloque(it, clase) {
    if (it.variantes.length) {
      var minimo = Math.min.apply(null, it.variantes.map(function (v) { return v.precio; }));
      return '<span class="' + clase + '">' + (it.variantes.length > 1 ? "<small>desde</small>" : "") + precioHTML(minimo) + "</span>";
    }
    if (it.precio === null) return '<span class="' + clase + ' consultar">Consultar precio</span>';
    var pct = descuento(it.precio, it.antes);
    return '<span class="' + clase + (pct > 0 ? " rebajado" : "") + '">' + precioHTML(it.precio) +
      (pct > 0 ? " <s>" + pesos(it.antes) + "</s>" : "") + "</span>";
  }

  function sePuedePedir(it) {
    return !!it && it.vigente && (it.variantes.length > 0 || it.precio !== null);
  }

  function botonMas(it) {
    if (!sePuedePedir(it)) return "";
    return '<button class="mas" type="button" data-agregar="' + esc(it.id) + '" aria-label="Agregar ' + esc(it.nombre) + ' al pedido">' +
      ICONO.mas + '<span class="mas-cantidad" aria-hidden="true"></span></button>';
  }

  // solo = último de una cantidad impar: en el celular va a lo ancho, así no queda un hueco al lado.
  function tarjetaProducto(p, solo) {
    return '<article class="prod' + (p.destacado ? " prod-destacado" : solo ? " prod-solo" : "") + '" data-texto="' + esc(p.buscar) + '">' +
      '<button class="prod-abrir" type="button" data-abrir="' + esc(p.id) + '">' +
        '<span class="prod-foto">' + fotoHTML(p, 600, 400, true) + sellos(p) +
          (p.destacado ? '<span class="sello sello-destacado">' + ICONO.estrella + "Recomendado</span>" : "") +
        "</span>" +
        '<span class="prod-texto">' +
          '<span class="prod-nombre">' + esc(p.nombre) + "</span>" +
          (p.sinTacc ? '<span class="sin-tacc">Sin TACC</span>' : "") +
          (p.descripcion ? '<span class="prod-desc">' + esc(p.descripcion) + "</span>" : "") +
          precioBloque(p, "prod-precio") +
        "</span>" +
      "</button>" +
      botonMas(p) +
    "</article>";
  }

  function tarjetaOferta(it, i) {
    // Los productos rebajados ya aparecen en su categoría: al buscar no se repiten acá.
    return '<article class="oferta' + (it.vigente ? "" : " oferta-mas-tarde") + '"' +
      (it.tipo === "oferta" ? ' data-texto="' + esc(it.buscar) + '"' : "") + ">" +
      '<button class="oferta-abrir" type="button" data-abrir="' + esc(it.id) + '">' +
        '<span class="oferta-foto">' + fotoHTML(it, 600, 400, i > 0) + sellos(it) +
          (it.validez ? '<span class="sello sello-tiempo">' + ICONO.reloj + esc(it.validez) + "</span>" : "") +
        "</span>" +
        '<span class="oferta-texto">' +
          '<span class="oferta-nombre">' + esc(it.nombre) + "</span>" +
          (it.descripcion ? '<span class="oferta-desc">' + esc(it.descripcion) + "</span>" : "") +
          precioBloque(it, "oferta-precio") +
        "</span>" +
      "</button>" +
      botonMas(it) +
    "</article>";
  }

  function dibujarCarta() {
    if (!categorias.length && !ofertas.length) {
      carta.innerHTML = '<p class="aviso">Todavía no hay productos cargados.</p>';
      return;
    }
    var html = "";
    if (ofertas.length) {
      html += '<section class="seccion seccion-ofertas" id="ofertas">' +
        '<div class="seccion-cabeza"><h2><span class="seccion-emoji" aria-hidden="true">🔥</span>Ofertas</h2>' +
          (ofertas.length > 1 ? '<span class="deslizar">Deslizá para ver más</span>' +
            '<span class="flechas"><button type="button" data-mover="-1" aria-label="Ofertas anteriores">' + ICONO.izquierda + "</button>" +
            '<button type="button" data-mover="1" aria-label="Más ofertas">' + ICONO.derecha + "</button></span>" : "") + "</div>" +
        '<div class="carrusel' + (ofertas.length === 1 ? " carrusel-uno" : "") + '">' + ofertas.map(tarjetaOferta).join("") + "</div>" +
      "</section>";
    }
    html += categorias.map(function (c) {
      // Los recomendados ocupan la fila entera; los demás van de a dos.
      var comunes = c.productos.filter(function (p) { return !p.destacado; }).length;
      return '<section class="seccion" id="' + esc(c.id) + '">' +
        '<div class="seccion-cabeza"><h2>' + (c.emoji ? '<span class="seccion-emoji" aria-hidden="true">' + esc(c.emoji) + "</span>" : "") + esc(c.nombre) + "</h2></div>" +
        '<div class="grilla">' + c.productos.map(function (p, i) {
          return tarjetaProducto(p, comunes % 2 === 1 && i === c.productos.length - 1);
        }).join("") + "</div>" +
      "</section>";
    }).join("");
    html += '<div class="sin-resultados" id="sin-resultados" role="status" hidden></div>';
    carta.innerHTML = html;
    var fila = carta.querySelector(".carrusel");
    if (fila) fila.addEventListener("scroll", marcarFlechas, { passive: true });
    marcarFlechas();
    if (campoBuscar.value) filtrar(campoBuscar.value);
    vigilarFotos();
    activarSeguimiento();
  }

  // Flechas para pasar las ofertas en la compu (con mouse no hay forma de deslizar).
  function marcarFlechas() {
    var fila = carta.querySelector(".carrusel");
    if (!fila) return;
    cadaUno(carta.querySelectorAll("[data-mover]"), function (b) {
      b.disabled = b.getAttribute("data-mover") === "1"
        ? fila.scrollLeft + fila.clientWidth >= fila.scrollWidth - 4
        : fila.scrollLeft <= 4;
    });
  }
  window.addEventListener("resize", marcarFlechas);

  function moverOfertas(sentido) {
    var fila = carta.querySelector(".carrusel");
    var paso = fila.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(fila).columnGap) || 12);
    fila.scrollBy({ left: sentido * paso * Math.max(1, Math.floor((fila.clientWidth + 1) / paso)), behavior: "smooth" });
  }

  function dibujarPie() {
    var botones = [];
    if (numeroWhatsApp()) {
      botones.push('<a class="pie-boton" href="' + esc(enlaceWhatsApp("")) + '" target="_blank" rel="noopener">' + ICONO.whatsapp + "WhatsApp</a>");
    }
    if (negocio.instagram) {
      botones.push('<a class="pie-boton" href="' + esc(enlaceInstagram()) + '" target="_blank" rel="noopener">' + ICONO.instagram + "Instagram</a>");
    }
    if (negocio.direccion) {
      botones.push('<a class="pie-boton" href="' + esc(enlaceMapa()) + '" target="_blank" rel="noopener">' + ICONO.ubicacion + "Cómo llegar</a>");
    }
    botones.push('<button class="pie-boton" type="button" data-compartir="1">' + ICONO.compartir + "Compartir</button>");

    pie.innerHTML =
      '<div class="pie-tarjeta">' +
        '<p class="pie-nombre">' + esc(negocio.nombre || "") + "</p>" +
        (negocio.direccion ? "<p>" + esc(negocio.direccion) + "</p>" : "") +
        (textoHorario() ? "<p>" + esc(textoHorario()) + "</p>" : "") +
        (negocio.pagos ? "<p>Medios de pago: " + esc(negocio.pagos) + "</p>" : "") +
        '<div class="pie-botones' + (botones.length % 2 ? " impar" : "") + '">' + botones.join("") + "</div>" +
      "</div>" +
      (datos.actualizado ? '<p class="pie-fecha">Precios actualizados el ' + esc(fecha(datos.actualizado)) + "</p>" : "") +
      '<p class="pie-legal">Precios en pesos argentinos, sujetos a cambios.</p>';
  }

  // ---------- Categoría activa mientras se hace scroll ----------

  function marcarPildora(boton) {
    cadaUno(pildoras.children, function (b) {
      b.setAttribute("aria-current", b === boton ? "true" : "false");
    });
    if (boton && pildoras.scrollTo) {
      // Mueve la fila de categorías (sin mover la página) para que se vean enteras la activa y, si entra,
      // la anterior: así a la izquierda nunca queda una pastilla cortada debajo de la lupa.
      var base = pildoras.firstElementChild.offsetLeft;
      var anterior = boton.previousElementSibling;
      var desde = anterior && boton.offsetLeft + boton.offsetWidth - anterior.offsetLeft <= pildoras.clientWidth - 40 ? anterior : boton;
      var objetivo = Math.max(0, desde.offsetLeft - base);
      var maximo = pildoras.scrollWidth - pildoras.clientWidth;
      // Con las últimas categorías la fila no llega: se suma espacio al final para que llegue.
      if (objetivo > maximo) pildoras.style.paddingRight = (28 + objetivo - maximo) + "px";
      pildoras.scrollTo({ left: objetivo, behavior: "smooth" });
    }
  }

  function activarSeguimiento() {
    if (observador) observador.disconnect();
    marcarPildora(pildoras.firstElementChild);
    if (!("IntersectionObserver" in window)) return;
    observador = new IntersectionObserver(function (entradas) {
      if (yendo) return;
      entradas.forEach(function (en) {
        if (en.isIntersecting) marcarPildora(pildoras.querySelector('[data-ir="' + en.target.id + '"]'));
      });
    }, { rootMargin: "-110px 0px -60% 0px" });
    cadaUno(carta.querySelectorAll(".seccion"), function (s) { observador.observe(s); });
  }

  // Al tocar una categoría la carta baja sola: mientras baja, la pastilla tocada queda fija
  // (antes se iban prendiendo una por una todas las del camino). Se suelta al llegar o si el cliente mueve la carta.
  var yendo = null;
  function soltarViaje() {
    clearTimeout(yendo);
    yendo = null;
  }
  window.addEventListener("scroll", function () {
    // Arriba de todo siempre va marcada la primera (al subir de golpe tocando la hora del iPhone quedaba otra).
    var primera = pildoras.firstElementChild;
    if (!yendo && window.pageYOffset < 40 && primera && primera.getAttribute("aria-current") !== "true") marcarPildora(primera);
    if (!yendo) return;
    clearTimeout(yendo);
    yendo = setTimeout(soltarViaje, 160);
  }, { passive: true });
  ["touchmove", "wheel"].forEach(function (gesto) {
    window.addEventListener(gesto, function () {
      if (!yendo) return;
      soltarViaje();
      if (observador) cadaUno(carta.querySelectorAll(".seccion"), function (s) { observador.unobserve(s); observador.observe(s); });
    }, { passive: true });
  });

  function irA(id) {
    soltarViaje();
    yendo = setTimeout(soltarViaje, 500);
    if (campoBuscar.value) cerrarBuscador();
    var seccion = $(id);
    if (seccion) seccion.scrollIntoView({ block: "start" });
    marcarPildora(pildoras.querySelector('[data-ir="' + id + '"]'));
  }

  // ---------- Buscador ----------

  function abrirBuscador() {
    buscador.hidden = false;
    nav.className = "nav buscando";
    campoBuscar.focus();
  }

  function cerrarBuscador() {
    anotarBusqueda();
    campoBuscar.value = "";
    filtrar("");
    buscador.hidden = true;
    nav.className = "nav";
  }

  // Primero busca lo escrito tal cual; si no hay nada, prueba con palabras parecidas (errores de tipeo).
  function filtrar(texto) {
    if (filtrarCon(texto, false) === 0) filtrarCon(texto, true);
  }

  function filtrarCon(texto, parecidas) {
    var palabras = palabrasBusqueda(texto);
    var buscando = palabras.length > 0;
    var total = 0;
    cadaUno(carta.querySelectorAll(".seccion"), function (s) {
      var visibles = 0;
      cadaUno(s.querySelectorAll(".prod, .oferta"), function (a) {
        var t = a.getAttribute("data-texto");
        // Sin data-texto = producto rebajado del carrusel: se busca en su categoría.
        var ok = !buscando || (t !== null && palabras.every(function (p) {
          return parecidas ? coincideParecido(p, t) : t.indexOf(p) !== -1;
        }));
        a.hidden = !ok;
        if (ok) visibles++;
      });
      cadaUno(s.querySelectorAll(".deslizar, .flechas"), function (e) { e.hidden = buscando; });
      s.hidden = visibles === 0;
      total += visibles;
    });
    var sin = $("sin-resultados");
    if (sin) {
      sin.hidden = !(palabras.length && total === 0);
      sin.innerHTML = "No encontramos “" + esc(String(texto).trim()) + "”. Probá con otra palabra." +
        '<button class="pie-boton" type="button" data-toda="1">Ver toda la carta</button>';
    }
    return total;
  }

  // ---------- Pedido ----------

  function guardarPedido() {
    // Se guarda también el nombre: si después algo se saca del pedido, se le puede decir al cliente qué fue.
    var lineas = pedido.map(function (l) {
      return { id: l.id, variante: l.variante, cantidad: l.cantidad, nombre: items[l.id] ? items[l.id].nombre : l.nombre };
    });
    try { localStorage.setItem(claveGuardado, JSON.stringify({ t: Date.now(), pedido: lineas, formulario: formulario, enviado: enviado })); } catch (e) { /* modo privado */ }
  }

  // Mesa, nombre y demás datos que ya escribió el cliente: al ir a WhatsApp y volver, muchos celulares
  // recargan la carta y antes había que escribirlos de nuevo. Quedan solo en su celular, el mismo tiempo que el pedido.
  function leerFormulario(f) {
    if (!f) return;
    Object.keys(formulario).forEach(function (campo) {
      if (typeof f[campo] === "string") formulario[campo] = f[campo];
    });
    if (!MODOS[formulario.modo] || (formulario.modo === "envio" && !negocio.envio)) formulario.modo = "";
  }

  // Trae el pedido guardado. Lo que ya no se puede pedir (terminó la oferta, se agotó o se borró) se saca
  // y se le avisa al cliente, para que no vea cambiar el total sin saber por qué.
  function leerPedido() {
    var g = null;
    try { g = JSON.parse(localStorage.getItem(claveGuardado)); } catch (e) { /* modo privado o dato roto */ }
    if (!g || !g.pedido || Date.now() - g.t > HORAS_PEDIDO * 3600000) return [];
    leerFormulario(g.formulario);
    enviado = !!g.enviado && g.pedido.length > 0;
    var quitados = [];
    var lista = [];
    g.pedido.forEach(function (l) {
      if (!l || !(l.cantidad > 0)) return;
      var it = items[l.id];
      var sigue = sePuedePedir(it) && (it.variantes.length
        ? it.variantes.some(function (v) { return v.nombre === l.variante; })
        : !l.variante);
      if (sigue) lista.push({ id: l.id, variante: l.variante || "", cantidad: l.cantidad });
      else quitados.push({ nombre: l.nombre || (it && it.nombre) || "", oferta: String(l.id).indexOf("oferta/") === 0 });
    });
    if (quitados.length) {
      pedido = lista;
      guardarPedido();
      avisarQuitados(quitados);
    }
    return lista;
  }

  function avisarQuitados(quitados) {
    var nombres = quitados.map(function (q) { return q.nombre; }).filter(Boolean);
    var texto;
    if (quitados.length === 1 && nombres.length === 1) {
      texto = quitados[0].oferta
        ? "Terminó la oferta “" + nombres[0] + "”: la sacamos de tu pedido."
        : "“" + nombres[0] + "” ya no está disponible: lo sacamos de tu pedido.";
    } else {
      texto = "Sacamos de tu pedido lo que ya no está disponible" + (nombres.length ? ": " + nombres.join(", ") : "") + ".";
    }
    avisar(texto, 6000);
  }

  function precioLinea(l) {
    var it = items[l.id];
    if (!it.variantes.length) return it.precio;
    for (var i = 0; i < it.variantes.length; i++) if (it.variantes[i].nombre === l.variante) return it.variantes[i].precio;
    return 0;
  }

  // Plata que se ahorra con el precio de oferta (precio de antes − precio de ahora). 0 = no está rebajado.
  function ahorroDe(it) {
    return it && !it.variantes.length && descuento(it.precio, it.antes) > 0 ? it.antes - it.precio : 0;
  }

  function ahorroPedido() {
    return pedido.reduce(function (s, l) { return s + ahorroDe(items[l.id]) * l.cantidad; }, 0);
  }

  function totalPedido() {
    return pedido.reduce(function (s, l) { return s + precioLinea(l) * l.cantidad; }, 0);
  }

  function unidades() {
    return pedido.reduce(function (s, l) { return s + l.cantidad; }, 0);
  }

  function agregar(id, numVariante, cantidad) {
    var it = items[id];
    if (!sePuedePedir(it)) return;
    var variante = it.variantes.length ? it.variantes[numVariante].nombre : "";
    var linea = null;
    pedido.forEach(function (l) { if (l.id === id && l.variante === variante) linea = l; });
    if (linea) linea.cantidad = Math.min(99, linea.cantidad + cantidad);
    else pedido.push({ id: id, variante: variante, cantidad: cantidad });
    guardarPedido();
    contar("agregó/" + (it.cargado || it.nombre) + (variante ? " (" + variante + ")" : ""));
    actualizarPedido();
    avisar("Agregaste " + (cantidad > 1 ? cantidad + " × " : "") + it.nombre + (variante ? " (" + opcionCorta(it, variante) + ")" : ""));
    barraPedido.className = "barra-pedido";
    void barraPedido.offsetWidth; // reinicia la animación
    barraPedido.className = "barra-pedido rebote";
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* sin vibración */ }
  }

  function cambiarLinea(i, delta) {
    var l = pedido[i];
    if (!l) return;
    var antes = copiaPedido();
    l.cantidad += delta;
    if (l.cantidad <= 0) pedido.splice(i, 1);
    if (!pedido.length) enviado = false;
    guardarPedido();
    actualizarPedido();
    if (!pedido.length) cerrarHoja();
    else refrescarPedido();
    if (l.cantidad <= 0) avisarDeshacer("Sacaste " + items[l.id].nombre, antes);
  }

  // Sacar algo o vaciar el pedido no pregunta nada: se hace, y durante unos segundos se puede deshacer.
  function copiaPedido() {
    return {
      lineas: pedido.map(function (l) { return { id: l.id, variante: l.variante, cantidad: l.cantidad }; }),
      aclaraciones: formulario.aclaraciones,
      enviado: enviado
    };
  }

  function vaciarPedido(texto) {
    var antes = copiaPedido();
    pedido = [];
    formulario.aclaraciones = ""; // eran de ese pedido
    enviado = false;
    guardarPedido();
    actualizarPedido();
    cerrarHoja();
    avisarDeshacer(texto, antes);
  }

  var paraDeshacer = null;
  function avisarDeshacer(texto, antes) {
    avisar(texto, 6000);
    paraDeshacer = antes;
    avisoFlotante.innerHTML = "<span>" + esc(texto) + '</span><button type="button" data-deshacer="1">Deshacer</button>';
    avisoFlotante.className = "aviso-flotante visible con-boton";
  }

  function deshacer() {
    if (!paraDeshacer) return;
    pedido = paraDeshacer.lineas.filter(function (l) { return sePuedePedir(items[l.id]); });
    formulario.aclaraciones = paraDeshacer.aclaraciones;
    enviado = paraDeshacer.enviado;
    guardarPedido();
    actualizarPedido();
    refrescarPedido();
    ocultarAviso();
  }

  // Números en los botones "+" y la barra de abajo.
  function actualizarPedido() {
    var porItem = {};
    pedido.forEach(function (l) { porItem[l.id] = (porItem[l.id] || 0) + l.cantidad; });
    cadaUno(document.querySelectorAll("[data-agregar]"), function (b) {
      var n = porItem[b.getAttribute("data-agregar")] || 0;
      b.className = n ? "mas tiene" : "mas";
      var burbuja = b.querySelector(".mas-cantidad");
      if (burbuja) burbuja.textContent = n || "";
    });
    var n = unidades();
    barraPedido.hidden = n === 0;
    document.body.className = n ? "con-pedido" : "";
    if (n) {
      botonPedido.innerHTML =
        '<span class="barra-icono">' + ICONO.bolsa + "<b>" + n + "</b></span>" +
        '<span class="barra-texto">Ver mi pedido</span>' +
        '<span class="barra-total">' + pesos(totalPedido()) + "</span>";
    }
  }

  // ¿Qué más le conviene sumar? Prioriza otras categorías, recomendados y ofertas.
  function sugerir(excluir, categoriaBase, cuantos) {
    var enPedido = {};
    pedido.forEach(function (l) { if (items[l.id]) enPedido[items[l.id].categoria] = true; });
    var candidatos = [];
    Object.keys(items).forEach(function (id, orden) {
      var it = items[id];
      if (excluir.indexOf(id) !== -1 || !sePuedePedir(it) || it.tipo === "sugerencia") return;
      var puntos = 0;
      if (it.categoria !== categoriaBase) puntos += 3;
      if (!enPedido[it.categoria]) puntos += 2;
      if (it.destacado) puntos += 2;
      if (it.tipo === "oferta" || descuento(it.precio, it.antes) > 0) puntos += 2;
      if (it.foto) puntos += 1;
      if (it.etiqueta) puntos += 1;
      candidatos.push({ it: it, puntos: puntos, orden: orden });
    });
    candidatos.sort(function (a, b) { return b.puntos - a.puntos || a.orden - b.orden; });
    var elegidos = [];
    var vistas = {};
    candidatos.forEach(function (c) { // primero, una de cada categoría
      if (elegidos.length < cuantos && !vistas[c.it.categoria]) {
        vistas[c.it.categoria] = true;
        elegidos.push(c.it);
      }
    });
    candidatos.forEach(function (c) {
      if (elegidos.length < cuantos && elegidos.indexOf(c.it) === -1) elegidos.push(c.it);
    });
    return elegidos;
  }

  // Si en el editor se cargó algo para "¿Le sumás algo?", sale eso (en ese orden);
  // si no, la carta elige sola. Lo que ya está en el pedido no se repite.
  function sugerenciasPedido(enPedido) {
    if (!extras.length) return sugerir(enPedido, null, 6);
    return extras.filter(function (it) { return enPedido.indexOf(it.id) === -1; });
  }

  function sugerenciasHTML(lista, titulo) {
    if (!lista.length) return "";
    return '<div class="sugerencias"><h3>' + esc(titulo) + '</h3><div class="sugerencias-fila">' +
      lista.map(function (it) {
        return '<div class="sug">' +
          '<button class="sug-abrir" type="button" data-abrir="' + esc(it.id) + '">' +
            '<span class="sug-foto">' + fotoHTML(it, 240, 160, false) + "</span>" +
            '<span class="sug-nombre">' + esc(it.nombre) + "</span>" +
            precioBloque(it, "sug-precio") +
          "</button>" +
          botonMas(it) +
        "</div>";
      }).join("") + "</div></div>";
  }

  // ---------- Ventanas (detalle, pedido, pantalla para el mozo) ----------

  function abrirHoja(tipo, html) {
    var yaAbierta = !hoja.hidden;
    hojaCaja.innerHTML = html;
    hojaCaja.className = "hoja-caja hoja-" + tipo;
    hojaCaja.setAttribute("aria-labelledby", "hoja-titulo");
    hojaAbierta = tipo;
    pantallaPrendida(tipo === "mozo");
    if (!yaAbierta) {
      ultimoFoco = document.activeElement;
      hoja.hidden = false;
      document.documentElement.className = "sin-scroll";
      void hoja.offsetWidth; // para que se vea la animación de entrada
      hoja.className = "hoja abierta";
      // Así el botón "atrás" del celular cierra la ventana en vez de salir de la carta.
      try { history.pushState({ hoja: true }, ""); } catch (e) { /* sin historial */ }
    }
    hojaCaja.scrollTop = 0;
    hojaCaja.focus();
    actualizarPedido();
  }

  // Mientras se le muestra el pedido al mozo, la pantalla del celular no se apaga (si el celular lo permite).
  var candado = null;
  function pantallaPrendida(si) {
    if (candado) candado.then(function (c) { c.release(); }).catch(function () { /* no se pudo */ });
    candado = null;
    if (si && navigator.wakeLock) {
      candado = navigator.wakeLock.request("screen");
      candado.catch(function () { /* el celular no quiso (ahorro de batería) */ });
    }
  }

  var desdePedido = false; // el producto abierto salió de "Mi pedido"
  var alturaPedido = 0; // hasta dónde había bajado el cliente en "Mi pedido"
  var volvioAlPedido = 0; // cuándo se volvió (para no tomar un doble toque como toque en el pedido)

  // Cierra lo de arriba: si el producto se abrió desde "Mi pedido", vuelve ahí; si no, a la carta.
  function cerrarVentana() {
    if (hojaAbierta !== "detalle" || !desdePedido) { cerrarHoja(); return; }
    volverAlPedido();
    if (history.state && history.state.encima) history.back();
  }

  function cerrarHoja(desdeHistorial) {
    if (hoja.hidden) return;
    desdePedido = false;
    hoja.className = "hoja";
    hoja.hidden = true;
    hojaCaja.innerHTML = "";
    document.documentElement.className = "";
    hojaAbierta = null;
    pantallaPrendida(false);
    if (!desdeHistorial && history.state && history.state.hoja) history.go(history.state.encima ? -2 : -1);
    if (ultimoFoco && ultimoFoco.focus && document.body.contains(ultimoFoco)) ultimoFoco.focus();
  }

  function cantidadHTML() {
    return '<div class="cantidad">' +
      '<button type="button" data-cantidad="-1" aria-label="Uno menos">' + ICONO.menos + "</button>" +
      '<span id="cantidad-valor" aria-live="polite">1</span>' +
      '<button type="button" data-cantidad="1" aria-label="Uno más">' + ICONO.mas + "</button>" +
    "</div>";
  }

  function abrirDetalle(id) {
    var it = items[id];
    if (!it) return;
    // Desde "Mi pedido" (¿Le sumás algo?): al cerrar o agregar se vuelve al pedido, no a la carta.
    if (hojaAbierta === "pedido") {
      alturaPedido = hojaCaja.scrollTop;
      desdePedido = true;
      try { history.pushState({ hoja: true, encima: true }, ""); } catch (e) { /* sin historial */ }
    }
    contar("vio/" + (it.cargado || it.nombre));
    seleccion = { id: id, variante: 0, cantidad: 1 };
    var conFotos = opcionesConFoto(it);
    var fotoGrande = it.foto || !it.variantes.length ? it : fotoDeOpcion(it, it.variantes[0].nombre);
    var html =
      '<button class="hoja-cerrar" type="button" data-cerrar="1" aria-label="Cerrar">' + ICONO.cerrar + "</button>" +
      '<div class="hoja-foto" style="--hr:' + proporcionDetalle(fotoGrande) + '">' + fotoHTML(fotoGrande, 800, 600, false, it.nombre, true) + sellos(it) + "</div>" +
      '<div class="hoja-cuerpo">' +
        (it.validez ? '<p class="hoja-validez' + (it.vigente ? "" : " mas-tarde") + '">' + ICONO.reloj + esc(it.validez) + "</p>" : "") +
        '<h2 id="hoja-titulo">' + esc(it.nombre) + "</h2>" +
        (it.sinTacc ? '<p class="sin-tacc sin-tacc-grande">Sin TACC · apto celíacos</p>' : "") +
        (it.descripcion ? '<p class="hoja-desc">' + esc(it.descripcion) + "</p>" : "") +
        (it.variantes.length
          ? '<fieldset class="opciones"><legend>Elegí una opción</legend>' +
            it.variantes.map(function (v, i) {
              return '<label class="opcion' + (i === 0 ? " elegida" : "") + '">' +
                '<input type="radio" name="variante" value="' + i + '"' + (i === 0 ? " checked" : "") + ">" +
                (conFotos ? '<span class="opcion-foto">' + fotoHTML(fotoDeOpcion(it, v.nombre), 120, 120, false) + "</span>" : "") +
                '<span class="opcion-nombre">' + esc(opcionCorta(it, v.nombre)) + "</span>" +
                '<span class="opcion-precio">' + precioHTML(v.precio) + "</span>" +
              "</label>";
            }).join("") + "</fieldset>"
          : precioBloque(it, "hoja-precio") + (ahorroDe(it) ? '<p class="ahorro">Ahorrás ' + pesos(ahorroDe(it)) + "</p>" : "")) +
        (!it.vigente ? '<p class="hoja-nota">Todavía no se puede pedir: ' + esc(it.validez.charAt(0).toLowerCase() + it.validez.slice(1)) + ".</p>" : "") +
        (it.precio === null && !it.variantes.length ? '<p class="hoja-nota">Consultá el precio en el local.</p>' : "") +
        sugerenciasHTML(sugerir([it.id], it.categoria, 4), "Va bien con") +
      "</div>" +
      (sePuedePedir(it)
        ? '<div class="hoja-pie">' + cantidadHTML() + '<button class="boton-principal" type="button" data-confirmar="1"></button></div>'
        : "");
    abrirHoja("detalle", html);
    actualizarBotonAgregar();
    mostrarOpciones();
  }

  // Si alguna opción queda tapada por el botón "Agregar" (celulares chicos, nombres largos), la ventana
  // baja apenas lo justo para que se vean todas: así nadie se pierde la "Simple" o la "Grande".
  // Baja como mucho un tercio de la foto, para que la foto siga a la vista.
  function mostrarOpciones() {
    var opciones = hojaCaja.querySelectorAll(".opcion");
    var pie = hojaCaja.querySelector(".hoja-pie");
    var foto = hojaCaja.querySelector(".hoja-foto");
    if (opciones.length < 2 || !pie || !foto) return;
    var falta = opciones[opciones.length - 1].getBoundingClientRect().bottom + 8 - pie.getBoundingClientRect().top;
    if (falta > 0) hojaCaja.scrollTop = Math.min(falta, foto.offsetHeight / 3);
  }

  // Si las opciones tienen foto propia, la foto grande muestra la elegida.
  // Al abrir se ve la misma foto que la tarjeta que tocó el cliente; cambia recién cuando elige una opción.
  function cambiarFotoDetalle() {
    var it = items[seleccion.id];
    var caja = hojaCaja.querySelector(".hoja-foto");
    if (!it || !caja || !opcionesConFoto(it)) return;
    cadaUno(caja.querySelectorAll(".sin-foto, .encuadre, .hoja-foto > img"), function (n) {
      if (n.parentNode) n.parentNode.removeChild(n);
    });
    var f = fotoDeOpcion(it, it.variantes[seleccion.variante].nombre);
    caja.style.setProperty("--hr", proporcionDetalle(f));
    caja.insertAdjacentHTML("afterbegin", fotoHTML(f, 800, 600, false, it.nombre, true));
  }

  function actualizarBotonAgregar() {
    var boton = hojaCaja.querySelector("[data-confirmar]");
    if (!boton) return;
    var it = items[seleccion.id];
    var unitario = it.variantes.length ? it.variantes[seleccion.variante].precio : it.precio;
    boton.innerHTML = "<span>Agregar</span><span>" + pesos(unitario * seleccion.cantidad) + "</span>";
    $("cantidad-valor").textContent = seleccion.cantidad;
    hojaCaja.querySelector('[data-cantidad="-1"]').disabled = seleccion.cantidad <= 1;
  }

  function puedeWhatsApp() {
    return !!negocio.pedidos_whatsapp && numeroWhatsApp().length >= 8;
  }

  // "5" -> "Mesa 5" ; "la de la ventana" -> "Mesa: la de la ventana". Solo si es para comer acá.
  function mesa() {
    var m = formulario.modo === "local" ? formulario.mesa.trim().replace(/^mesa\s*:?\s*/i, "") : "";
    return m ? (/^\d/.test(m) ? "Mesa " : "Mesa: ") + m : "";
  }

  function mensajeWhatsApp() {
    var partes = [
      "¡Hola" + (negocio.nombre ? " " + negocio.nombre : "") + "! Quiero hacer este pedido:",
      "",
      pedido.map(function (l) {
        var it = items[l.id];
        return "• " + l.cantidad + " × " + it.nombre + (l.variante ? " (" + opcionCorta(it, l.variante) + ")" : "") + " — " + pesos(precioLinea(l) * l.cantidad);
      }).join("\n"),
      "",
      "*Total: " + pesos(totalPedido()) + "*"
    ];
    var extra = [];
    if (formulario.modo === "local") extra.push("*Para comer en el local*" + (mesa() ? " · *" + mesa() + "*" : ""));
    else if (formulario.modo === "retiro") extra.push("*Para retirar en el local*");
    else if (formulario.modo === "envio") extra.push("*Envío a domicilio*" + (formulario.direccion.trim() ? ": " + formulario.direccion.trim() : ""));
    if (formulario.nombre.trim()) extra.push("Nombre: " + formulario.nombre.trim());
    if (formulario.aclaraciones.trim()) extra.push("Aclaraciones: " + formulario.aclaraciones.trim());
    if (extra.length) partes.push("", extra.join("\n"));
    return partes.join("\n");
  }

  // Lo que falta completar para mandar el pedido por WhatsApp ("" = está todo).
  function faltaEnFormulario() {
    if (!formulario.modo || (formulario.modo === "envio" && !negocio.envio)) return "modo";
    if (formulario.modo === "envio" && !formulario.direccion.trim()) return "direccion";
    return "";
  }

  function formularioHTML() {
    function modo(valor) {
      return '<button class="modo" type="button" role="radio" data-modo="' + valor + '" aria-checked="' + (formulario.modo === valor) + '">' + MODOS[valor] + "</button>";
    }
    return '<div class="formulario">' +
      '<div class="campo" id="campo-modo"><span id="titulo-modo">¿Para comer acá o para retirar?</span>' +
        '<div class="modos" role="radiogroup" aria-labelledby="titulo-modo">' + modo("local") + modo("retiro") + (negocio.envio ? modo("envio") : "") + "</div>" +
        '<p class="falta" id="falta-modo" hidden>Elegí una opción para poder mandar el pedido.</p>' +
      "</div>" +
      (formulario.modo === "local"
        ? '<label class="campo"><span>Número de mesa <small>(opcional)</small></span><input data-campo="mesa" type="text" inputmode="numeric" autocomplete="off" maxlength="30" value="' + esc(formulario.mesa) + '" placeholder="Ej.: 5"></label>'
        : "") +
      (formulario.modo === "envio" && negocio.envio
        ? '<label class="campo" id="campo-direccion"><span>Dirección de entrega</span><input data-campo="direccion" type="text" autocomplete="street-address" maxlength="120" value="' + esc(formulario.direccion) + '" placeholder="Calle, número y barrio">' +
          '<p class="falta" id="falta-direccion" hidden>Escribí la dirección para que te lo llevemos.</p></label>'
        : "") +
      '<label class="campo"><span>Tu nombre</span><input data-campo="nombre" type="text" autocomplete="given-name" maxlength="60" value="' + esc(formulario.nombre) + '" placeholder="Para saber de quién es el pedido"></label>' +
      '<label class="campo"><span>Aclaraciones <small>(opcional)</small></span><textarea data-campo="aclaraciones" rows="2" maxlength="300" placeholder="Ej.: sin azúcar, con leche descremada">' + esc(formulario.aclaraciones) + "</textarea></label>" +
    "</div>";
  }

  function pedidoHTML() {
    var whatsapp = puedeWhatsApp();
    var local = whatsapp ? estadoLocal(ahora()) : null;
    var cerrado = !!local && !local.abierto;
    var total = pesos(totalPedido());
    var idsEnPedido = pedido.map(function (l) { return l.id; });
    // El título y la cruz van en una barra propia: al bajar, la cruz nunca queda encima de un "+".
    return '<div class="hoja-cabeza"><h2 id="hoja-titulo">Mi pedido</h2>' +
        '<button class="hoja-cerrar" type="button" data-cerrar="1" aria-label="Cerrar">' + ICONO.cerrar + "</button></div>" +
      '<div class="hoja-cuerpo">' +
        (whatsapp && enviado
          ? '<div class="ya-enviado"><strong>¿Ya mandaste este pedido?</strong>' +
              '<div><button type="button" data-enviado="si">Sí, empezar otro</button><button type="button" data-enviado="no">Todavía no</button></div></div>'
          : "") +
        '<ul class="lineas">' +
          pedido.map(function (l, i) {
            var it = items[l.id];
            return '<li class="linea">' +
              '<span class="linea-foto">' + fotoHTML(fotoDeOpcion(it, l.variante), 120, 120, false) + "</span>" +
              '<span class="linea-texto"><strong>' + esc(it.nombre) + "</strong>" +
                (l.variante ? "<small>" + esc(opcionCorta(it, l.variante)) + "</small>" : "") +
                '<span class="linea-precio">' + pesos(precioLinea(l) * l.cantidad) + "</span>" +
              "</span>" +
              '<span class="cantidad cantidad-chica">' +
                '<button type="button" data-linea="' + i + '" data-delta="-1" aria-label="' + (l.cantidad === 1 ? "Quitar " : "Uno menos de ") + esc(it.nombre) + '">' + (l.cantidad === 1 ? ICONO.tacho : ICONO.menos) + "</button>" +
                "<span>" + l.cantidad + "</span>" +
                '<button type="button" data-linea="' + i + '" data-delta="1" aria-label="Uno más de ' + esc(it.nombre) + '">' + ICONO.mas + "</button>" +
              "</span>" +
            "</li>";
          }).join("") +
        "</ul>" +
        '<div class="total"><span>Total</span><strong>' + total + "</strong></div>" +
        (ahorroPedido() ? '<p class="ahorro ahorro-total">Con las ofertas ahorrás ' + pesos(ahorroPedido()) + "</p>" : "") +
        sugerenciasHTML(sugerenciasPedido(idsEnPedido), "¿Le sumás algo?") +
        (whatsapp ? formularioHTML() : "") +
        '<p class="hoja-nota">' + (whatsapp
          ? (cerrado ? "Podés dejar tu pedido armado y mandarlo cuando abramos." : "Se abre WhatsApp con tu pedido ya escrito: solo tenés que enviarlo.")
          : "Cuando estés listo, mostrale tu pedido al mozo o en la caja.") + "</p>" +
      "</div>" +
      '<div class="hoja-pie hoja-pie-columna">' +
        (whatsapp && cerrado
          ? '<div class="aviso-cerrado" role="status"><strong>Ahora estamos cerrados</strong>' +
              (local.texto ? "<span>" + esc(local.texto) + "</span>" : "") + "</div>" +
            '<button class="boton-texto" type="button" data-mostrar-mozo="1">Mostrar el pedido en pantalla grande</button>'
          : whatsapp
          ? '<a class="boton-principal boton-whatsapp" id="enviar-whatsapp" href="' + esc(enlaceWhatsApp(mensajeWhatsApp())) + '" target="_blank" rel="noopener">' +
              ICONO.whatsapp + "<span>Pedir por WhatsApp</span><span>" + total + "</span></a>" +
            '<button class="boton-texto" type="button" data-mostrar-mozo="1">Mostrar el pedido en pantalla grande</button>'
          : '<button class="boton-principal" type="button" data-mostrar-mozo="1"><span>Mostrar pedido</span><span>' + total + "</span></button>") +
        '<button class="boton-texto" type="button" data-vaciar="1">Vaciar pedido</button>' +
      "</div>";
  }

  function mostrarFalta(que) {
    var aviso = $("falta-" + que);
    var campo = $("campo-" + que);
    if (!aviso || !campo) return;
    aviso.hidden = false;
    campo.className = "campo con-falta";
    campo.scrollIntoView({ block: "center", behavior: "smooth" });
    var control = campo.querySelector(que === "modo" ? ".modo" : "input");
    if (control && control.focus) control.focus({ preventScroll: true });
    try { if (navigator.vibrate) navigator.vibrate([20, 60, 20]); } catch (er) { /* sin vibración */ }
  }

  function abrirPedido() {
    if (pedido.length) abrirHoja("pedido", pedidoHTML());
  }

  function refrescarPedido() {
    if (hojaAbierta !== "pedido") return;
    // Se vuelve a dibujar todo, pero sin que se note: misma altura, misma sugerencia a la vista y mismo botón elegido.
    var y = hojaCaja.scrollTop;
    var fila = hojaCaja.querySelector(".sugerencias-fila");
    var x = fila ? fila.scrollLeft : 0;
    var foco = document.activeElement;
    var marca = null;
    if (foco && hojaCaja.contains(foco)) {
      if (foco.hasAttribute("data-linea")) marca = '[data-linea="' + foco.getAttribute("data-linea") + '"][data-delta="' + foco.getAttribute("data-delta") + '"]';
      else if (foco.hasAttribute("data-modo")) marca = '[data-modo="' + foco.getAttribute("data-modo") + '"]';
    }
    hojaCaja.innerHTML = pedidoHTML();
    hojaCaja.scrollTop = y;
    fila = hojaCaja.querySelector(".sugerencias-fila");
    if (fila) fila.scrollLeft = x;
    foco = marca && hojaCaja.querySelector(marca);
    if (foco) foco.focus({ preventScroll: true });
    actualizarPedido();
  }

  function abrirMozo() {
    var habiaVentana = !hoja.hidden;
    ocultarAviso(); // pantalla limpia para el mozo
    abrirHoja("mozo",
      '<div class="mozo">' +
        '<p class="mozo-titulo" id="hoja-titulo">' + esc(negocio.nombre || "Pedido") + "</p>" +
        "<ul>" + pedido.map(function (l) {
          return "<li><b>" + l.cantidad + " ×</b> " + esc(items[l.id].nombre) + (l.variante ? " <small>(" + esc(opcionCorta(items[l.id], l.variante)) + ")</small>" : "") + "</li>";
        }).join("") + "</ul>" +
        (formulario.modo && MODOS[formulario.modo] ? '<p class="mozo-modo">' + esc(MODOS[formulario.modo] + (mesa() ? " · " + mesa() : "")) + "</p>" : "") +
        (formulario.nombre.trim() ? '<p class="mozo-nombre">A nombre de <b>' + esc(formulario.nombre.trim()) + "</b></p>" : "") +
        (formulario.aclaraciones.trim() ? '<p class="mozo-nota">' + esc(formulario.aclaraciones.trim()) + "</p>" : "") +
        '<p class="mozo-total">Total ' + pesos(totalPedido()) + "</p>" +
        '<p class="mozo-ayuda">Mostrale esta pantalla al mozo o en la caja.</p>' +
        '<button class="boton-principal" type="button" data-volver-pedido="1"><span>Volver</span></button>' +
      "</div>");
    // Así el botón "atrás" del celular vuelve al pedido en vez de cerrar todo.
    if (habiaVentana) {
      try { history.pushState({ hoja: true, encima: true }, ""); } catch (e) { /* sin historial */ }
    }
  }

  function volverAlPedido() {
    var desdeProducto = desdePedido;
    desdePedido = false;
    abrirHoja("pedido", pedidoHTML());
    if (desdeProducto) {
      hojaCaja.scrollTop = alturaPedido;
      volvioAlPedido = Date.now();
    }
  }

  // ---------- Compartir y avisos ----------

  function compartir() {
    var url = location.href.split("#")[0].split("?")[0];
    var nombre = negocio.nombre || "la carta";
    if (navigator.share) {
      navigator.share({ title: nombre, text: "Mirá la carta de " + nombre, url: url }).catch(function () { /* cancelado */ });
      return;
    }
    window.open("https://wa.me/?text=" + encodeURIComponent("Mirá la carta de " + nombre + ": " + url), "_blank");
  }

  var temporizadorAviso = null;
  function avisar(texto, duracion) {
    paraDeshacer = null;
    avisoFlotante.textContent = texto;
    avisoFlotante.className = "aviso-flotante visible" + (duracion ? " largo" : "");
    clearTimeout(temporizadorAviso);
    // Los avisos largos duran un poco más para que se alcancen a leer (de 1,9 a 3,5 segundos).
    temporizadorAviso = setTimeout(ocultarAviso, duracion || Math.min(3500, 1500 + texto.length * 25));
  }

  function ocultarAviso() {
    clearTimeout(temporizadorAviso);
    paraDeshacer = null;
    avisoFlotante.className = "aviso-flotante";
  }

  // ---------- Estadísticas (panel de visitas) ----------
  // Cuenta visitas y toques en el panel de GoatCounter (la dirección está en index.html, meta "contador-visitas").
  // Nunca manda lo que escribe el cliente en el pedido (nombre, dirección). Si el contador no carga
  // (sin señal, bloqueador de publicidad), la carta anda igual. En la compu (localhost) no cuenta.
  // Para que no cuente las visitas del dueño: abrir la carta una vez con #toggle-goatcounter al final.
  var contadorPendientes = [];
  var contadorListo = false;

  function contar(ruta, titulo) {
    ruta = String(ruta).replace(/\s+/g, " ").trim().slice(0, 120);
    var dato = { path: ruta, title: String(titulo || ruta).slice(0, 200), event: ruta !== "/" };
    if (ruta === "/") dato.title = "Carta";
    else dato.referrer = ""; // los toques no repiten de dónde vino la visita
    if (contadorListo) {
      try { window.goatcounter.count(dato); } catch (e) { /* el contador nunca frena la carta */ }
    } else if (contadorPendientes.length < 40) {
      contadorPendientes.push(dato);
    }
  }

  function empezarContador() {
    var meta = document.querySelector('meta[name="contador-visitas"]');
    if (!meta || !meta.content || document.querySelector("script[data-goatcounter]")) return;
    contar("/"); // la visita (la marca del QR, ?utm_source=..., viaja aparte y el panel la muestra en "Campaigns")
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://gc.zgo.at/count.js";
    s.setAttribute("data-goatcounter", meta.content);
    s.setAttribute("data-goatcounter-settings", '{"no_onload": true}');
    s.onload = function () {
      if (!window.goatcounter || !window.goatcounter.count) return;
      contadorListo = true;
      var lista = contadorPendientes;
      contadorPendientes = [];
      lista.forEach(function (d) { try { window.goatcounter.count(d); } catch (e) { /* nada */ } });
    };
    document.body.appendChild(s);
  }

  // Búsquedas: se anota lo que quedó escrito cuando el cliente deja de escribir (no cada letra).
  var busquedaEspera = null;
  var busquedasAnotadas = {};
  function resumenPedido() {
    var n = unidades();
    return n + (n === 1 ? " producto · " : " productos · ") + pesos(totalPedido());
  }

  function anotarBusqueda() {
    clearTimeout(busquedaEspera);
    var texto = String(campoBuscar.value || "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 40);
    if (texto.length < 3 || /\d{6,}/.test(texto.replace(/\D/g, "")) || busquedasAnotadas[texto]) return;
    busquedasAnotadas[texto] = true;
    var sin = $("sin-resultados");
    var encontro = !(sin && !sin.hidden);
    contar((encontro ? "buscó/" : "buscó sin encontrar/") + texto);
  }

  // ---------- Toques ----------

  document.addEventListener("click", function (e) {
    var t = e.target;
    var el;
    if (!t.closest) return;

    // Doble toque en "Agregar" o en la cruz: el segundo caería en un botón de "Mi pedido".
    if (hojaAbierta === "pedido" && Date.now() - volvioAlPedido < 400) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }

    if (t.closest("[data-cerrar]")) { cerrarVentana(); return; }

    // Antes de abrir WhatsApp: que diga si es para comer acá, para retirar o con envío.
    if (t.closest("#enviar-whatsapp")) {
      if (localCerrado()) { // cerró mientras armaba el pedido
        e.preventDefault();
        refrescarPedido();
        return;
      }
      var falta = faltaEnFormulario();
      if (falta) {
        e.preventDefault();
        mostrarFalta(falta);
      } else {
        enviado = true; // al volver de WhatsApp se le pregunta si lo mandó
        guardarPedido();
      }
      return;
    }

    if ((el = t.closest("[data-agregar]"))) {
      var id = el.getAttribute("data-agregar");
      if (items[id] && items[id].variantes.length) abrirDetalle(id);
      else {
        agregar(id, 0, 1);
        refrescarPedido();
      }
      return;
    }

    if ((el = t.closest("[data-abrir]"))) { abrirDetalle(el.getAttribute("data-abrir")); return; }

    if ((el = t.closest("[data-cantidad]"))) {
      seleccion.cantidad = Math.max(1, Math.min(99, seleccion.cantidad + Number(el.getAttribute("data-cantidad"))));
      actualizarBotonAgregar();
      return;
    }

    if (t.closest("[data-confirmar]")) {
      agregar(seleccion.id, seleccion.variante, seleccion.cantidad);
      cerrarVentana();
      return;
    }

    if ((el = t.closest("[data-linea]"))) {
      cambiarLinea(Number(el.getAttribute("data-linea")), Number(el.getAttribute("data-delta")));
      return;
    }

    if (t.closest("[data-vaciar]")) {
      vaciarPedido("Vaciaste tu pedido");
      return;
    }
    if ((el = t.closest("[data-enviado]"))) {
      if (el.getAttribute("data-enviado") === "si") vaciarPedido("Listo, podés armar otro pedido");
      else {
        enviado = false;
        guardarPedido();
        refrescarPedido();
      }
      return;
    }
    if (t.closest("[data-deshacer]")) { deshacer(); return; }

    if (t.closest("[data-mostrar-mozo]")) { abrirMozo(); return; }
    if (t.closest("[data-volver-pedido]")) {
      if (history.state && history.state.encima) history.back(); // vuelve por el historial (lo atiende "popstate")
      else volverAlPedido();
      return;
    }

    if ((el = t.closest("[data-modo]"))) {
      formulario.modo = el.getAttribute("data-modo");
      guardarPedido();
      refrescarPedido();
      return;
    }

    if (t.closest("[data-reintentar]")) {
      carta.innerHTML = '<p class="cargando">Cargando carta…</p>';
      cargar();
      return;
    }

    if (t.closest("[data-toda]")) { cerrarBuscador(); return; }
    if ((el = t.closest("[data-mover]"))) { moverOfertas(Number(el.getAttribute("data-mover"))); return; }
    if ((el = t.closest("[data-ir]"))) { irA(el.getAttribute("data-ir")); return; }
    if (t.closest("[data-compartir]")) { compartir(); return; }
  });

  // Toques que se cuentan en el panel (va después del de arriba: si el pedido se frenó, no cuenta).
  document.addEventListener("click", function (e) {
    var t = e.target;
    var el;
    if (!t.closest) return;
    if (t.closest("#enviar-whatsapp")) {
      if (!e.defaultPrevented) {
        contar("pedido por WhatsApp/" + (MODOS[formulario.modo] || "sin elegir"), resumenPedido());
      }
      return;
    }
    if (t.closest("[data-mostrar-mozo]")) { contar("mostró el pedido al mozo", resumenPedido()); return; }
    if (t.closest("[data-compartir]")) { contar("tocó/Compartir"); return; }
    if ((el = t.closest("[data-ir]"))) { contar("categoría/" + (el.textContent || el.getAttribute("data-ir"))); return; }
    if ((el = t.closest("a[href]"))) {
      var h = el.getAttribute("href");
      if (/instagram\.com/.test(h)) contar("tocó/Instagram");
      else if (/wa\.me/.test(h)) contar("tocó/WhatsApp");
      else if (/google\.com\/maps/.test(h)) contar("tocó/Cómo llegar");
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target.name === "variante") {
      seleccion.variante = Number(e.target.value);
      cadaUno(hojaCaja.querySelectorAll(".opcion"), function (o) {
        o.className = o.contains(e.target) ? "opcion elegida" : "opcion";
      });
      cambiarFotoDetalle();
      actualizarBotonAgregar();
    }
  });

  document.addEventListener("input", function (e) {
    var campo = e.target.getAttribute && e.target.getAttribute("data-campo");
    if (campo) {
      formulario[campo] = e.target.value;
      if (campo === "direccion" && e.target.value.trim() && $("falta-direccion")) $("falta-direccion").hidden = true;
      var enlace = $("enviar-whatsapp");
      if (enlace) enlace.href = enlaceWhatsApp(mensajeWhatsApp());
      guardarPedido();
    }
  });

  botonPedido.addEventListener("click", abrirPedido);
  $("abrir-buscador").addEventListener("click", abrirBuscador);
  $("cerrar-buscador").addEventListener("click", cerrarBuscador);
  var buscando = false;
  campoBuscar.addEventListener("input", function () {
    filtrar(campoBuscar.value);
    // Al empezar a escribir, sube hasta el principio de la carta para ver los resultados.
    if (campoBuscar.value && !buscando) window.scrollTo(0, carta.offsetTop - nav.offsetHeight);
    buscando = !!campoBuscar.value;
    clearTimeout(busquedaEspera);
    busquedaEspera = setTimeout(anotarBusqueda, 1500);
  });
  campoBuscar.addEventListener("keydown", function (e) {
    if (e.key === "Escape") cerrarBuscador();
    if (e.key === "Enter") campoBuscar.blur(); // esconde el teclado, que tapa los resultados
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && hojaAbierta) cerrarVentana();
  });
  window.addEventListener("popstate", function () {
    if (hojaAbierta && history.state && history.state.hoja) {
      if (hojaAbierta === "mozo" || desdePedido) volverAlPedido();
      return;
    }
    cerrarHoja(true);
  });

  // Con una ventana abierta, deslizar el dedo mueve solo la ventana, nunca la carta de atrás
  // (en iPhone y en algunos Android "overflow: hidden" no alcanza).
  var toque = null;
  document.addEventListener("touchstart", function (e) {
    toque = hojaAbierta && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!hojaAbierta || !toque || e.touches.length !== 1 || !e.cancelable) return;
    var dx = e.touches[0].clientX - toque.x;
    var dy = e.touches[0].clientY - toque.y;
    var el = e.target;
    if (!hojaCaja.contains(el)) { e.preventDefault(); return; } // el fondo oscuro no se desliza
    if (Math.abs(dx) > Math.abs(dy)) return; // las filas que se deslizan de costado ("¿Le sumás algo?")
    // Se deja si algo de la ventana (o un cuadro de texto adentro) todavía puede moverse para ese lado.
    for (; el && el !== document.body; el = el.parentNode) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
        if (dy > 0 && el.scrollTop > 0) return;
        if (dy < 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return;
      }
      if (el === hojaCaja) break;
    }
    e.preventDefault();
  }, { passive: false });

  cargar();
})();

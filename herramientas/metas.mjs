// Completa en index.html lo que se ve al compartir el link de la carta por WhatsApp, Instagram o Facebook:
// nombre del local, una descripción y una foto (fotos/compartir.jpg, 1200 × 630).
// También avisa al celular que baje la foto de portada apenas abre la carta (carga más rápido).
// Lo usan el editor al guardar y PUBLICAR, así siempre coincide con la carta.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { RAIZ, archivoCarta, leerCartas, urlPublica } from "./revisar-menu.mjs";

const INICIO = "<!-- PARA-COMPARTIR: lo completa solo el editor al guardar (nombre, foto y descripción que se ven al pasar el link por WhatsApp) -->";
const FIN = "<!-- /PARA-COMPARTIR -->";
const FOTO = "fotos/compartir.jpg";

function esc(texto) {
  return String(texto ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function existe(relativa) {
  return relativa ? fs.stat(path.join(RAIZ, relativa)).then(() => true, () => false) : false;
}

// La mejor foto para la vista previa: portada, un recomendado, una oferta, el logo o cualquier producto.
async function elegirFoto(datos) {
  const n = datos.negocio || {};
  const productos = (datos.categorias || []).filter((c) => c.disponible !== false).flatMap((c) => c.productos || []);
  const candidatas = [
    [n.portada, false],
    ...productos.filter((p) => p.destacado && p.disponible !== false).map((p) => [p.foto, false]),
    ...(datos.ofertas || []).filter((o) => o.activa !== false).map((o) => [o.foto, false]),
    [n.logo, true],
    ...productos.filter((p) => p.disponible !== false).map((p) => [p.foto, false]),
  ];
  for (const [foto, esLogo] of candidatas) if (await existe(foto)) return { foto, esLogo };
  return null;
}

async function armarFoto(elegida) {
  const sharp = (await import("sharp")).default;
  const origen = path.join(RAIZ, elegida.foto);
  const imagen = elegida.esLogo
    ? sharp(origen).resize(1200, 630, { fit: "contain", background: "#2B1408" })
    : sharp(origen).resize(1200, 630, { fit: "cover", position: "attention" });
  const datos = await imagen.flatten({ background: "#2B1408" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  await fs.writeFile(path.join(RAIZ, FOTO), datos);
  return huella(datos);
}

function huella(datos) {
  return crypto.createHash("sha1").update(datos).digest("hex").slice(0, 8);
}

// La dirección de la carta sin la marca del QR (?utm_source=qr-mesa) y terminada en "/",
// para armar bien el link y la foto al compartir.
function direccionLimpia(url) {
  if (!url) return "";
  try {
    const u = new URL(url);
    u.search = "";
    u.hash = "";
    if (!u.pathname.endsWith("/")) u.pathname += "/";
    return u.toString();
  } catch {
    return "";
  }
}

// Ícono de la pestaña y del celular ("Agregar a inicio"), hecho con el logo y el mismo encuadre
// que tiene en la carta (logo_ajuste). Devuelve las líneas para index.html o [] si no hay logo.
const ICONOS = [["fotos/icono-32.png", 32], ["fotos/icono-180.png", 180], ["fotos/icono-192.png", 192]];

function recorteCuadrado(ancho, alto, aj) {
  // Igual que .encuadre en estilos.css, con un marco cuadrado.
  const r = ancho / alto;
  const z = aj && aj.zoom > 0 ? aj.zoom : 1;
  const x = aj && aj.x != null ? aj.x / 100 : 0.5;
  const y = aj && aj.y != null ? aj.y / 100 : 0.5;
  const anchoMarcos = Math.max(1, r) * z; // ancho de la foto medido en "marcos"
  const lado = ancho / anchoMarcos; // lado del marco en píxeles de la foto
  const izq = (anchoMarcos - 1) * x * lado;
  const arriba = (anchoMarcos / r - 1) * y * lado;
  const L = Math.max(1, Math.round(lado));
  return { left: Math.round(izq), top: Math.round(arriba), width: L, height: L };
}

async function armarIconos(n) {
  if (!(await existe(n.logo))) return [];
  const sharp = (await import("sharp")).default;
  const origen = path.join(RAIZ, n.logo);
  const { width, height } = await sharp(origen).metadata();
  const c = recorteCuadrado(width, height, n.logo_ajuste);
  // Si el recorte se sale de la foto (zoom menor a 1), se completa con el color de la carta.
  const extra = { top: Math.max(0, -c.top), left: Math.max(0, -c.left),
    bottom: Math.max(0, c.top + c.height - height), right: Math.max(0, c.left + c.width - width) };
  const base = await sharp(origen)
    .extend({ ...extra, background: "#2B1408" })
    .extract({ left: c.left + extra.left, top: c.top + extra.top, width: c.width, height: c.height })
    .flatten({ background: "#2B1408" }).png().toBuffer();
  // Igual que en la carta: el logo en un círculo, acá sobre el color oscuro de la carta y con aire
  // alrededor (el celular redondea las puntas del ícono).
  const L = c.width;
  const circulo = Buffer.from(`<svg width="${L}" height="${L}"><circle cx="${L / 2}" cy="${L / 2}" r="${L / 2}" fill="#fff"/></svg>`);
  const redondo = await sharp(base).composite([{ input: circulo, blend: "dest-in" }]).png().toBuffer();
  const borde = Math.round(L * 0.07);
  const base2 = await sharp(redondo)
    .extend({ top: borde, bottom: borde, left: borde, right: borde, background: "#2B1408" })
    .flatten({ background: "#2B1408" }).png().toBuffer();
  const lineas = [];
  for (const [archivo, lado] of ICONOS) {
    const datos = await sharp(base2).resize(lado, lado).png({ compressionLevel: 9, palette: lado > 32 }).toBuffer();
    await fs.writeFile(path.join(RAIZ, archivo), datos);
    const v = huella(datos);
    if (lado === 180) lineas.push(`<link rel="apple-touch-icon" href="${archivo}?v=${v}">`);
    else lineas.push(`<link rel="icon" type="image/png" sizes="${lado}x${lado}" href="${archivo}?v=${v}">`);
  }
  return lineas;
}

// Si no se puede armar (o no hay logo), un círculo con la inicial del local.
function iconoInicial(nombre) {
  const letra = esc((String(nombre).trim()[0] || "C").toUpperCase());
  return `<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='32' fill='%23502314'/%3E%3Ctext x='32' y='44' font-size='34' text-anchor='middle' fill='%23FFF8F0' font-family='Arial' font-weight='bold'%3E${encodeURIComponent(letra)}%3C/text%3E%3C/svg%3E">`;
}

export async function actualizarMetas() {
  const archivoHtml = path.join(RAIZ, "index.html");
  const html = await fs.readFile(archivoHtml, "utf8");
  const i = html.indexOf(INICIO);
  const f = html.indexOf(FIN);
  if (i === -1 || f === -1) return false;

  const datos = JSON.parse(await fs.readFile(path.join(RAIZ, archivoCarta((await leerCartas()).encendida)), "utf8"));
  const n = datos.negocio || {};
  const nombre = String(n.nombre || "Carta").trim();
  const titulo = `${nombre} · Carta`;
  const quien = [n.subtitulo, n.direccion].filter(Boolean).join(" · ");
  const hayOfertas = (datos.ofertas || []).some((o) => o.activa !== false);
  const descripcion = `${quien ? quien + ". " : ""}Mirá la carta con fotos y precios actualizados${hayOfertas ? ", y las ofertas del día" : ""}.`;
  const base = direccionLimpia(await urlPublica());

  let foto = null;
  const elegida = await elegirFoto(datos);
  if (elegida) {
    try {
      foto = `${FOTO}?v=${await armarFoto(elegida)}`;
    } catch (e) {
      console.log("  (No pude preparar la foto para compartir: " + e.message + ")");
      // Si no se pudo armar una nueva, se sigue usando la que ya estaba (antes se perdía la foto).
      const vieja = await fs.readFile(path.join(RAIZ, FOTO)).catch(() => null);
      if (vieja) foto = `${FOTO}?v=${huella(vieja)}`;
    }
  }

  const lineas = [
    INICIO,
    `<title>${esc(titulo)}</title>`,
    `<meta name="description" content="${esc(descripcion)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:locale" content="es_AR">`,
    `<meta property="og:site_name" content="${esc(nombre)}">`,
    `<meta property="og:title" content="${esc(titulo)}">`,
    `<meta property="og:description" content="${esc(descripcion)}">`,
  ];
  if (base) lineas.push(`<meta property="og:url" content="${esc(base)}">`);
  if (base && foto) {
    lineas.push(
      `<meta property="og:image" content="${esc(base + foto)}">`,
      `<meta property="og:image:width" content="1200">`,
      `<meta property="og:image:height" content="630">`,
      `<meta property="og:image:alt" content="${esc(nombre)}">`,
      `<meta name="twitter:card" content="summary_large_image">`);
  }
  let iconos = [];
  try {
    iconos = await armarIconos(n);
  } catch (e) {
    console.log("  (No pude preparar el ícono con el logo: " + e.message + ")");
    // Se siguen usando los que ya estaban, si hay.
    for (const [archivo, lado] of ICONOS) {
      const viejo = await fs.readFile(path.join(RAIZ, archivo)).catch(() => null);
      if (!viejo) continue;
      if (lado === 180) iconos.push(`<link rel="apple-touch-icon" href="${archivo}?v=${huella(viejo)}">`);
      else iconos.push(`<link rel="icon" type="image/png" sizes="${lado}x${lado}" href="${archivo}?v=${huella(viejo)}">`);
    }
  }
  lineas.push(...(iconos.length ? iconos : [iconoInicial(nombre)]));
  // La portada es lo más grande de la pantalla: que el celular empiece a bajarla de entrada.
  if (await existe(n.portada)) lineas.push(`<link rel="preload" as="image" href="${esc(n.portada)}" fetchpriority="high">`);
  lineas.push(FIN);
  const nuevo = html.slice(0, i) + lineas.join("\n  ") + html.slice(f + FIN.length);
  if (nuevo !== html) await fs.writeFile(archivoHtml, nuevo);
  return true;
}

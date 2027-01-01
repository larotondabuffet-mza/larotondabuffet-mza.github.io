// Las cartas guardadas (cartas.json): qué se puede hacer con la lista. Lo usan el editor del celular (nube.js)
// y la notebook (servidor.mjs), para que las reglas sean las mismas en los dos lados.
// Solo cambia la lista: los archivos de las cartas no se tocan ni se borran nunca.
"use strict";

globalThis.Cartas = {
  // Sin cartas.json hay una sola carta: la 1 (menu.json).
  deFabrica: () => ({ encendida: "1", cartas: [{ id: "1", nombre: "Carta 1" }] }),

  archivo: (id) => (id === "1" ? "menu.json" : `menu-${id}.json`),

  // Identificador para una carta nueva. Lleva la hora para que no se repita aunque se creen
  // dos a la vez, una en la notebook y otra en el celular.
  idNuevo: (lista) => `${lista.cartas.length + 1}-${Date.now().toString(36)}`,

  // pedido = { accion: "crear" | "nombre" | "encender" | "borrar", id, nombre }
  cambiar(lista, { accion, id, nombre }) {
    const carta = lista.cartas.find((c) => c.id === id);
    const limpio = String(nombre || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (accion !== "crear" && !carta) throw new Error("Esa carta ya no existe.");
    if (accion === "crear" || accion === "nombre") {
      if (!limpio) throw new Error("Escribile un nombre a la carta.");
      if (lista.cartas.some((c) => c.id !== id && c.nombre.toLowerCase() === limpio.toLowerCase())) {
        throw new Error("Ya hay una carta con ese nombre. Poné otro.");
      }
    }
    if (accion === "crear") {
      if (carta) throw new Error("Esa carta ya existe.");
      lista.cartas.push({ id, nombre: limpio });
    } else if (accion === "nombre") {
      carta.nombre = limpio;
    } else if (accion === "encender") {
      lista.encendida = id;
    } else if (accion === "borrar") {
      if (id === lista.encendida) throw new Error("Esa carta está encendida: encendé otra antes de sacarla.");
      if (id === "1") throw new Error("La primera carta no se puede sacar.");
      lista.cartas = lista.cartas.filter((c) => c !== carta);
    } else {
      throw new Error("No entendí el pedido.");
    }
    return lista;
  },
};

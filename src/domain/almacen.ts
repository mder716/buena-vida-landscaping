// Persistencia versionada en una sola clave propia. Nunca toca otras claves del navegador.
import type { Estado } from "./modelo";
import { cotizar } from "./reglas";

export const CLAVE_ESTADO = "buena-vida-paisajismo.estado";
export const CLAVE_BORRADOR = "buena-vida-paisajismo.borrador";

export interface Adaptador {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

type Obj = Record<string, unknown>;
const esObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const esTexto = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const esEntero = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
const esFecha = (v: unknown) => esTexto(v) && !Number.isNaN(Date.parse(v));

function duplicados(lista: Obj[], campo: string, nombre: string, problemas: string[]) {
  const vistos = new Set<unknown>();
  for (const item of lista) {
    const id = item[campo];
    if (!esTexto(id)) problemas.push(`Hay ${nombre} sin ${campo}.`);
    else if (vistos.has(id)) problemas.push(`${campo} duplicado en ${nombre}: ${id}.`);
    vistos.add(id);
  }
  return vistos;
}

function lista(v: unknown, nombre: string, problemas: string[]): Obj[] {
  if (!Array.isArray(v) || !v.every(esObj)) {
    problemas.push(`Falta la lista de ${nombre} o está incompleta.`);
    return [];
  }
  return v;
}

/** Devuelve todos los problemas encontrados; lista vacía significa copia válida. */
export function validarEstado(valor: unknown): string[] {
  const problemas: string[] = [];
  if (!esObj(valor)) return ["La copia no tiene el formato esperado."];
  if (valor["schemaVersion"] !== 2) problemas.push("Versión de formato desconocida.");
  if (!esEntero(valor["revision"])) problemas.push("Falta el número de revisión.");
  const entidades = esObj(valor["entidades"]) ? valor["entidades"] : {};
  const actores = lista(entidades["actores"], "actores", problemas);
  const pedidos = lista(entidades["pedidos"], "pedidos", problemas);
  const propuestas = lista(entidades["propuestas"], "propuestas", problemas);
  const eventos = lista(valor["eventos"], "eventos", problemas);
  const comandos = lista(valor["comandos"], "comandos", problemas);

  const idsActores = duplicados(actores, "id", "actores", problemas);
  const idsPedidos = duplicados(pedidos, "id", "pedidos", problemas);
  duplicados(pedidos, "codigo", "pedidos", problemas);
  const idsPropuestas = duplicados(propuestas, "id", "propuestas", problemas);
  const idsComandos = duplicados(comandos, "id", "comandos", problemas);
  duplicados(eventos, "id", "eventos", problemas);

  for (const p of pedidos) {
    const nombre = esTexto(p["codigo"]) ? p["codigo"] : "sin código";
    const sup = p["superficieM2"];
    const tarifa = p["tarifaPorM2"];
    const minimo = p["minimo"];
    if (!esTexto(p["codigo"]) || !/^PAI-\d{4,}$/.test(p["codigo"])) problemas.push(`Código de pedido inválido: ${nombre}.`);
    if (typeof sup !== "number" || !(sup > 0) || p["unidad"] !== "m2") problemas.push(`Superficie inválida en ${nombre}.`);
    else if (!esEntero(tarifa) || !esEntero(minimo) || p["estimado"] !== cotizar(sup, tarifa, minimo))
      problemas.push(`El estimado de ${nombre} no coincide con su tarifa y mínimo guardados.`);
    if (p["estado"] !== "Nuevo") problemas.push(`Estado desconocido en ${nombre}.`);
    if (!esFecha(p["fecha"])) problemas.push(`Fecha inválida en ${nombre}.`);
    for (const campo of ["espacio", "modalidadId", "modalidadNombre", "presupuestoId", "presupuestoEtiqueta", "barrio", "email", "catalogoVersion"])
      if (!esTexto(p[campo])) problemas.push(`Falta ${campo} en ${nombre}.`);
    if (typeof p["visita"] !== "boolean") problemas.push(`Falta el dato de visita en ${nombre}.`);
    if (!esEntero(p["version"])) problemas.push(`Falta la versión de ${nombre}.`);
  }
  for (const pr of propuestas) {
    const id = String(pr["id"]);
    if (!idsPedidos.has(pr["pedidoId"])) problemas.push(`La propuesta ${id} apunta a un pedido que no existe.`);
    if (!idsActores.has(pr["creadorId"])) problemas.push(`La propuesta ${id} tiene un creador que no existe.`);
    if (pr["decisorId"] !== null && !idsActores.has(pr["decisorId"])) problemas.push(`La propuesta ${id} tiene un decisor que no existe.`);
    if (!["pendiente", "aprobada", "rechazada"].includes(String(pr["decision"]))) problemas.push(`Decisión desconocida en ${id}.`);
    if (!Array.isArray(pr["cambios"]) || !esTexto(pr["motivo"]) || !esEntero(pr["versionDePartida"])) problemas.push(`La propuesta ${id} está incompleta.`);
  }
  for (const c of comandos) {
    const id = String(c["id"]);
    if (!idsActores.has(c["actorId"])) problemas.push(`El comando ${id} tiene un actor que no existe.`);
    if (!["aplicado", "rechazado"].includes(String(c["resultado"])) || !esEntero(c["revisionEsperada"]) || !esFecha(c["instante"]) || !esTexto(c["tipo"]))
      problemas.push(`El comando ${id} está incompleto.`);
  }
  for (const e of eventos) {
    const id = String(e["id"]);
    if (!idsComandos.has(e["comandoId"])) problemas.push(`El evento ${id} apunta a un comando que no existe.`);
    if (!idsPedidos.has(e["entidadId"]) && !idsPropuestas.has(e["entidadId"])) problemas.push(`El evento ${id} apunta a un registro que no existe.`);
    if (!esObj(e["efecto"]) || !esTexto(e["tipo"]) || !esTexto(e["estadoNuevo"])) problemas.push(`El evento ${id} está incompleto.`);
  }
  return problemas;
}

/** v1 → v2: suma revision 1 y listas vacías de eventos y comandos; ids y cantidades intactos. */
export function migrarV1(v1: Obj): unknown {
  return { schemaVersion: 2, revision: 1, entidades: v1["entidades"], eventos: [], comandos: [] };
}

export type Lectura =
  | { ok: true; estado: Estado; migrado: boolean }
  | { ok: false; motivo: string; detalle: string[] };

/** Lee una copia completa o la rechaza entera: no hay restauración parcial. */
export function leerCopia(texto: string): Lectura {
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: "La copia está truncada o no se puede leer.", detalle: [] };
  }
  if (!esObj(crudo)) return { ok: false, motivo: "La copia no tiene el formato esperado.", detalle: [] };
  const version = crudo["schemaVersion"];
  if (version !== 1 && version !== 2) {
    return { ok: false, motivo: "La copia es de una versión que esta página no conoce.", detalle: [] };
  }
  const candidato = version === 1 ? migrarV1(crudo) : crudo;
  const detalle = validarEstado(candidato);
  if (detalle.length > 0) {
    return { ok: false, motivo: "La copia tiene datos incompletos o referencias rotas.", detalle };
  }
  return { ok: true, estado: candidato as Estado, migrado: version === 1 };
}

export type Guardado = { ok: true } | { ok: false; motivo: string };

export function guardar(adaptador: Adaptador, estado: Estado): Guardado {
  try {
    adaptador.setItem(CLAVE_ESTADO, JSON.stringify(estado));
    return { ok: true };
  } catch {
    return {
      ok: false,
      motivo: "No pudimos guardar en este navegador. No se perdió nada de lo que escribiste: probá de nuevo.",
    };
  }
}

export type Carga =
  | { tipo: "listo"; estado: Estado; origen: "semilla" | "guardado" | "migrado"; aviso: string | null }
  | { tipo: "error"; motivo: string; detalle: string[] };

/** La semilla se carga solo si la clave no existe. Una copia inválida nunca se pisa sola. */
export function cargar(adaptador: Adaptador, semilla: () => Estado): Carga {
  let texto: string | null;
  try {
    texto = adaptador.getItem(CLAVE_ESTADO);
  } catch {
    return { tipo: "error", motivo: "Este navegador no permite leer los datos guardados.", detalle: [] };
  }
  if (texto === null) {
    const estado = semilla();
    const guardado = guardar(adaptador, estado);
    return { tipo: "listo", estado, origen: "semilla", aviso: guardado.ok ? null : guardado.motivo };
  }
  const lectura = leerCopia(texto);
  if (!lectura.ok) return { tipo: "error", motivo: lectura.motivo, detalle: lectura.detalle };
  if (!lectura.migrado) return { tipo: "listo", estado: lectura.estado, origen: "guardado", aviso: null };
  // La migración ya se validó completa; recién ahora reemplaza la copia anterior.
  const guardado = guardar(adaptador, lectura.estado);
  return { tipo: "listo", estado: lectura.estado, origen: "migrado", aviso: guardado.ok ? null : guardado.motivo };
}

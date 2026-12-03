// Motor de comandos: recibe un estado y devuelve otro nuevo, sin tocar el original.
import type { Catalogo } from "./catalogo";
import type { Comando, Estado, Pedido } from "./modelo";
import { cotizar, parseSuperficie, validarDatos, type DatosPedido, type Errores } from "./reglas";

export interface ComandoConfirmar {
  id: string;
  actorId: string;
  revisionEsperada: number;
  datos: DatosPedido;
}

export type Resultado =
  | { tipo: "aplicado"; estado: Estado; pedido: Pedido; repetido: boolean }
  | { tipo: "invalido"; errores: Errores; mensaje: string }
  | { tipo: "conflicto"; revisionVigente: number; mensaje: string }
  | { tipo: "id-reutilizado"; mensaje: string };

function estable(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(estable).join(",")}]`;
  if (valor !== null && typeof valor === "object") {
    const o = valor as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${estable(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(valor) ?? "null";
}

/** El correlativo se deriva de los pedidos existentes: no hay contador aparte. */
export function siguienteCodigo(pedidos: readonly Pedido[]): string {
  const mayor = pedidos.reduce((max, p) => Math.max(max, Number(p.codigo.slice(4)) || 0), 0);
  return `PAI-${String(mayor + 1).padStart(4, "0")}`;
}

function limpiar(datos: DatosPedido): DatosPedido {
  return {
    ...datos,
    superficie: datos.superficie.trim(),
    barrio: datos.barrio.trim(),
    email: datos.email.trim(),
  };
}

export function confirmarPedido(
  estado: Estado,
  comando: ComandoConfirmar,
  contexto: { ahora: string; catalogo: Catalogo },
): Resultado {
  const datos = limpiar(comando.datos);

  // 1. Idempotencia: el mismo id con los mismos datos devuelve el mismo resultado.
  const previo = estado.comandos.find((c) => c.id === comando.id);
  if (previo) {
    const evento = estado.eventos.find((e) => e.comandoId === previo.id);
    const pedido = estado.entidades.pedidos.find((p) => p.id === evento?.entidadId);
    if (previo.resultado === "aplicado" && pedido && estable(previo.datos) === estable(datos)) {
      return { tipo: "aplicado", estado, pedido, repetido: true };
    }
    return {
      tipo: "id-reutilizado",
      mensaje: "Este envío ya se usó con otros datos. No guardamos nada: volvé a revisar el pedido.",
    };
  }

  // 2. Entradas y referencias.
  const errores = validarDatos(contexto.catalogo, datos);
  if (!estado.entidades.actores.some((a) => a.id === comando.actorId)) {
    return { tipo: "invalido", errores, mensaje: "No reconocemos quién envía el pedido." };
  }
  const modalidad = contexto.catalogo.modalidades.find((m) => m.id === datos.modalidadId);
  const rango = contexto.catalogo.rangos.find((r) => r.id === datos.presupuestoId);
  const superficie = parseSuperficie(datos.superficie);
  if (Object.keys(errores).length > 0 || !modalidad || !rango || !superficie.ok) {
    return { tipo: "invalido", errores, mensaje: "Faltan datos o hay algo para corregir." };
  }

  // 3. Revisión esperada: si el estado cambió desde que se revisó, no se escribe nada.
  if (comando.revisionEsperada !== estado.revision) {
    return {
      tipo: "conflicto",
      revisionVigente: estado.revision,
      mensaje:
        "Mientras revisabas entraron otros cambios. Ya actualizamos los datos: repasá el resumen y confirmá de nuevo.",
    };
  }

  const codigo = siguienteCodigo(estado.entidades.pedidos);
  const pedido: Pedido = {
    id: `pedido-${codigo.slice(4)}`,
    codigo,
    version: 1,
    espacio: datos.espacio,
    superficieM2: superficie.m2,
    unidad: "m2",
    modalidadId: modalidad.id,
    modalidadNombre: modalidad.nombre,
    tarifaPorM2: modalidad.tarifaPorM2,
    minimo: modalidad.minimo,
    estimado: cotizar(superficie.m2, modalidad.tarifaPorM2, modalidad.minimo),
    catalogoVersion: contexto.catalogo.version,
    presupuestoId: rango.id,
    presupuestoEtiqueta: rango.etiqueta,
    barrio: datos.barrio,
    email: datos.email,
    visita: datos.visita,
    fecha: contexto.ahora,
    estado: "Nuevo",
  };
  const revision = estado.revision + 1;
  const registro: Comando = {
    id: comando.id,
    tipo: "ConfirmarPedido",
    entidad: "pedido",
    actorId: comando.actorId,
    instante: contexto.ahora,
    revisionEsperada: comando.revisionEsperada,
    datos,
    resultado: "aplicado",
    revisionResultante: revision,
    motivoRechazo: null,
  };
  return {
    tipo: "aplicado",
    repetido: false,
    pedido,
    estado: {
      ...estado,
      revision,
      entidades: { ...estado.entidades, pedidos: [...estado.entidades.pedidos, pedido] },
      comandos: [...estado.comandos, registro],
      eventos: [
        ...estado.eventos,
        {
          id: `evento-${String(estado.eventos.length + 1).padStart(4, "0")}`,
          comandoId: comando.id,
          tipo: "PedidoRegistrado",
          entidadId: pedido.id,
          instante: contexto.ahora,
          estadoAnterior: null,
          estadoNuevo: "Nuevo",
          efecto: { codigo, estimado: pedido.estimado },
          motivo: null,
        },
      ],
    },
  };
}

export interface Conciliacion {
  eventos: { cantidad: number; total: number };
  fichas: { cantidad: number; total: number };
  coincide: boolean;
  diferencia: { cantidad: number; total: number };
  sinEvento: string[];
  /** null cuando no hay pedidos: la interfaz muestra «Sin datos». */
  promedio: number | null;
}

/** Reconstruye cantidad e importe total desde los eventos y los compara con las fichas. */
export function conciliar(estado: Estado): Conciliacion {
  const registrados = estado.eventos.filter((e) => e.tipo === "PedidoRegistrado");
  const eventos = {
    cantidad: registrados.length,
    total: registrados.reduce((s, e) => s + (typeof e.efecto["estimado"] === "number" ? e.efecto["estimado"] : 0), 0),
  };
  const pedidos = estado.entidades.pedidos;
  const fichas = { cantidad: pedidos.length, total: pedidos.reduce((s, p) => s + p.estimado, 0) };
  const conEvento = new Set(registrados.map((e) => e.entidadId));
  return {
    eventos,
    fichas,
    coincide: eventos.cantidad === fichas.cantidad && eventos.total === fichas.total,
    diferencia: { cantidad: fichas.cantidad - eventos.cantidad, total: fichas.total - eventos.total },
    sinEvento: pedidos.filter((p) => !conEvento.has(p.id)).map((p) => p.codigo),
    promedio: fichas.cantidad === 0 ? null : Math.round(fichas.total / fichas.cantidad),
  };
}

// Modelo del dominio. Ver README para el dibujo de entidades y transiciones.

export interface Actor {
  id: string;
  nombre: string;
  rol: string;
}

/** Dato confirmado: todo lo que lleva es instantánea histórica y no se edita desde la página. */
export interface Pedido {
  id: string;
  codigo: string;
  version: number;
  espacio: string;
  superficieM2: number;
  unidad: "m2";
  modalidadId: string;
  modalidadNombre: string;
  tarifaPorM2: number;
  minimo: number;
  estimado: number;
  catalogoVersion: string;
  presupuestoId: string;
  presupuestoEtiqueta: string;
  barrio: string;
  email: string;
  visita: boolean;
  fecha: string;
  estado: "Nuevo";
}

export interface Propuesta {
  id: string;
  pedidoId: string;
  versionDePartida: number;
  cambios: { campo: string; de: string; a: string }[];
  motivo: string;
  creadorId: string;
  creadaEn: string;
  decision: "pendiente" | "aprobada" | "rechazada";
  decisorId: string | null;
  decididaEn: string | null;
  motivoDecision: string | null;
}

export interface Comando {
  id: string;
  tipo: string;
  entidad: string;
  actorId: string;
  instante: string;
  revisionEsperada: number;
  datos: unknown;
  resultado: "aplicado" | "rechazado";
  revisionResultante: number | null;
  motivoRechazo: string | null;
}

export interface Evento {
  id: string;
  comandoId: string;
  tipo: string;
  entidadId: string;
  instante: string;
  estadoAnterior: string | null;
  estadoNuevo: string;
  efecto: Record<string, string | number | boolean>;
  motivo: string | null;
}

export interface Estado {
  schemaVersion: 2;
  revision: number;
  entidades: {
    actores: Actor[];
    pedidos: Pedido[];
    propuestas: Propuesta[];
  };
  eventos: Evento[];
  comandos: Comando[];
}

/** Borrador en revisión: no reserva nada ni consume numeración. */
export interface Borrador {
  id: string;
  operacionId: string;
  catalogoVersion: string;
  actualizadoEn: string;
  revisionEsperada: number;
  datos: import("./reglas").DatosPedido;
}

export const ACTOR_VISITANTE = "actor-visitante";

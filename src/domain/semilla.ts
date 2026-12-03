import type { Estado, Pedido } from "./modelo";

// Datos sintéticos. Los cinco comandos aplicados explican cómo se llegó a este estado
// y no se vuelven a ejecutar al cargar.

function pedido(
  n: number,
  p: Pick<
    Pedido,
    | "espacio"
    | "superficieM2"
    | "modalidadId"
    | "modalidadNombre"
    | "tarifaPorM2"
    | "minimo"
    | "estimado"
    | "presupuestoId"
    | "presupuestoEtiqueta"
    | "barrio"
    | "visita"
    | "fecha"
  >,
): Pedido {
  const numero = String(n).padStart(4, "0");
  return {
    id: `pedido-${numero}`,
    codigo: `PAI-${numero}`,
    version: 1,
    unidad: "m2",
    catalogoVersion: "2026-12",
    email: `caso${numero}@example.com`,
    estado: "Nuevo",
    ...p,
  };
}

const PARQ = { modalidadId: "parquizacion-inicial", modalidadNombre: "Parquización inicial", tarifaPorM2: 5000, minimo: 100000 };
const DIS = { modalidadId: "diseno-por-etapas", modalidadNombre: "Diseño por etapas", tarifaPorM2: 9000, minimo: 180000 };
const REN = { modalidadId: "renovacion-de-temporada", modalidadNombre: "Renovación de temporada", tarifaPorM2: 3500, minimo: 100000 };
const HASTA = { presupuestoId: "hasta-150", presupuestoEtiqueta: "Hasta $ 150.000" };
const MEDIO = { presupuestoId: "150-400", presupuestoEtiqueta: "De $ 150.000 a $ 400.000" };
const MAS = { presupuestoId: "mas-400", presupuestoEtiqueta: "Más de $ 400.000" };

export function crearSemilla(): Estado {
  return {
    schemaVersion: 2,
    revision: 5,
    entidades: {
      actores: [
        { id: "actor-visitante", nombre: "Visitante de la página", rol: "Carga pedidos desde el formulario (actor de prueba)" },
        { id: "actor-lucia", nombre: "Lucía (mostrador)", rol: "Crea propuestas de corrección (actor de prueba)" },
        { id: "actor-ramiro", nombre: "Ramiro (paisajismo)", rol: "Revisa propuestas (actor de prueba)" },
      ],
      pedidos: [
        pedido(1, { espacio: "Patio", superficieM2: 30, ...PARQ, estimado: 150000, ...HASTA, barrio: "Villa Urquiza", visita: true, fecha: "2026-11-10T14:20:00.000Z" }),
        pedido(2, { espacio: "Balcón", superficieM2: 8, ...REN, estimado: 100000, ...HASTA, barrio: "Caballito", visita: false, fecha: "2026-11-14T19:05:00.000Z" }),
        pedido(3, { espacio: "Jardín", superficieM2: 35, ...DIS, estimado: 315000, ...MEDIO, barrio: "Saavedra", visita: true, fecha: "2026-11-19T13:40:00.000Z" }),
        pedido(4, { espacio: "Terraza", superficieM2: 60, ...DIS, estimado: 540000, ...MAS, barrio: "Colegiales", visita: true, fecha: "2026-11-26T15:10:00.000Z" }),
      ],
      propuestas: [
        {
          id: "propuesta-0001",
          pedidoId: "pedido-0002",
          versionDePartida: 1,
          cambios: [{ campo: "barrio", de: "Caballito", a: "Almagro" }],
          motivo: "En el mostrador comentaron que el balcón queda en Almagro.",
          creadorId: "actor-lucia",
          creadaEn: "2026-11-27T12:00:00.000Z",
          decision: "rechazada",
          decisorId: "actor-ramiro",
          decididaEn: "2026-11-28T13:30:00.000Z",
          motivoDecision: "No hay constancia escrita del cambio; se mantiene el dato que cargó la persona.",
        },
        {
          id: "propuesta-0002",
          pedidoId: "pedido-0003",
          versionDePartida: 1,
          cambios: [{ campo: "superficieM2", de: "35", a: "45" }],
          motivo: "Las medidas que mandaron por mail suman 45 m², no 35.",
          creadorId: "actor-lucia",
          creadaEn: "2026-11-30T14:15:00.000Z",
          decision: "pendiente",
          decisorId: null,
          decididaEn: null,
          motivoDecision: null,
        },
      ],
    },
    comandos: [
      { id: "cmd-semilla-01", tipo: "ImportarPedidos", entidad: "pedido", actorId: "actor-lucia", instante: "2026-11-20T12:00:00.000Z", revisionEsperada: 0, datos: { pedidos: ["pedido-0001", "pedido-0002", "pedido-0003"], origen: "cuaderno del vivero" }, resultado: "aplicado", revisionResultante: 1, motivoRechazo: null },
      { id: "cmd-semilla-02", tipo: "ConfirmarPedido", entidad: "pedido", actorId: "actor-visitante", instante: "2026-11-26T15:10:00.000Z", revisionEsperada: 1, datos: { espacio: "Terraza", superficie: "60", modalidadId: "diseno-por-etapas", presupuestoId: "mas-400", barrio: "Colegiales", email: "caso0004@example.com", visita: true }, resultado: "aplicado", revisionResultante: 2, motivoRechazo: null },
      { id: "cmd-semilla-03", tipo: "CrearPropuesta", entidad: "propuesta", actorId: "actor-lucia", instante: "2026-11-27T12:00:00.000Z", revisionEsperada: 2, datos: { propuestaId: "propuesta-0001", pedidoId: "pedido-0002" }, resultado: "aplicado", revisionResultante: 3, motivoRechazo: null },
      { id: "cmd-semilla-04", tipo: "RechazarPropuesta", entidad: "propuesta", actorId: "actor-ramiro", instante: "2026-11-28T13:30:00.000Z", revisionEsperada: 3, datos: { propuestaId: "propuesta-0001" }, resultado: "aplicado", revisionResultante: 4, motivoRechazo: null },
      { id: "cmd-semilla-05", tipo: "CrearPropuesta", entidad: "propuesta", actorId: "actor-lucia", instante: "2026-11-30T14:15:00.000Z", revisionEsperada: 4, datos: { propuestaId: "propuesta-0002", pedidoId: "pedido-0003" }, resultado: "aplicado", revisionResultante: 5, motivoRechazo: null },
      { id: "cmd-semilla-06", tipo: "ConfirmarPedido", entidad: "pedido", actorId: "actor-visitante", instante: "2026-12-01T16:45:00.000Z", revisionEsperada: 5, datos: { espacio: "Frente", superficie: "12 m", modalidadId: "parquizacion-inicial", presupuestoId: "hasta-150", barrio: "Boedo", email: "caso-rechazado@example.com", visita: false }, resultado: "rechazado", revisionResultante: null, motivoRechazo: "Superficie con unidad ambigua («12 m»). No generó evento ni consumió código." },
    ],
    eventos: [
      { id: "evento-0001", comandoId: "cmd-semilla-01", tipo: "PedidoRegistrado", entidadId: "pedido-0001", instante: "2026-11-20T12:00:00.000Z", estadoAnterior: null, estadoNuevo: "Nuevo", efecto: { codigo: "PAI-0001", estimado: 150000 }, motivo: "Carga inicial desde el cuaderno del vivero" },
      { id: "evento-0002", comandoId: "cmd-semilla-01", tipo: "PedidoRegistrado", entidadId: "pedido-0002", instante: "2026-11-20T12:00:00.000Z", estadoAnterior: null, estadoNuevo: "Nuevo", efecto: { codigo: "PAI-0002", estimado: 100000 }, motivo: "Carga inicial desde el cuaderno del vivero" },
      { id: "evento-0003", comandoId: "cmd-semilla-01", tipo: "PedidoRegistrado", entidadId: "pedido-0003", instante: "2026-11-20T12:00:00.000Z", estadoAnterior: null, estadoNuevo: "Nuevo", efecto: { codigo: "PAI-0003", estimado: 315000 }, motivo: "Carga inicial desde el cuaderno del vivero" },
      { id: "evento-0004", comandoId: "cmd-semilla-02", tipo: "PedidoRegistrado", entidadId: "pedido-0004", instante: "2026-11-26T15:10:00.000Z", estadoAnterior: null, estadoNuevo: "Nuevo", efecto: { codigo: "PAI-0004", estimado: 540000 }, motivo: null },
      { id: "evento-0005", comandoId: "cmd-semilla-03", tipo: "PropuestaCreada", entidadId: "propuesta-0001", instante: "2026-11-27T12:00:00.000Z", estadoAnterior: null, estadoNuevo: "pendiente", efecto: { pedidoId: "pedido-0002" }, motivo: "En el mostrador comentaron que el balcón queda en Almagro." },
      { id: "evento-0006", comandoId: "cmd-semilla-04", tipo: "PropuestaRechazada", entidadId: "propuesta-0001", instante: "2026-11-28T13:30:00.000Z", estadoAnterior: "pendiente", estadoNuevo: "rechazada", efecto: { pedidoId: "pedido-0002", cambiosAplicados: false }, motivo: "No hay constancia escrita del cambio; se mantiene el dato que cargó la persona." },
      { id: "evento-0007", comandoId: "cmd-semilla-05", tipo: "PropuestaCreada", entidadId: "propuesta-0002", instante: "2026-11-30T14:15:00.000Z", estadoAnterior: null, estadoNuevo: "pendiente", efecto: { pedidoId: "pedido-0003" }, motivo: "Las medidas que mandaron por mail suman 45 m², no 35." },
    ],
  };
}

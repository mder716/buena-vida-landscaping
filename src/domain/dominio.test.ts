import { describe, expect, it } from "vitest";

import { CLAVE_ESTADO, cargar, guardar, leerCopia, type Adaptador } from "./almacen";
import { CATALOGO, type Catalogo } from "./catalogo";
import { conciliar, confirmarPedido, type ComandoConfirmar } from "./motor";
import { cotizar, parseSuperficie, sugerir, type DatosPedido } from "./reglas";
import { crearSemilla } from "./semilla";

const AHORA = "2026-12-03T13:00:00.000Z";
const ctx = { ahora: AHORA, catalogo: CATALOGO };

const patio: DatosPedido = {
  espacio: "Patio",
  superficie: "20",
  modalidadId: "diseno-por-etapas",
  presupuestoId: "hasta-150",
  barrio: "Villa Crespo",
  email: "prueba@example.com",
  visita: true,
};

function comando(extra: Partial<ComandoConfirmar> = {}): ComandoConfirmar {
  return { id: "op-1", actorId: "actor-visitante", revisionEsperada: 5, datos: patio, ...extra };
}

function memoria(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  let fallar = false;
  let escrituras = 0;
  const adaptador: Adaptador = {
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => {
      if (fallar) throw new Error("QuotaExceededError");
      escrituras += 1;
      datos.set(k, v);
    },
  };
  return {
    adaptador,
    datos,
    romper: (valor: boolean) => {
      fallar = valor;
    },
    escrituras: () => escrituras,
  };
}

describe("superficie y mínimo por modalidad", () => {
  it("con tarifa 100 por m² y mínimo 500, 3 m² cotiza 500", () => {
    expect(cotizar(3, 100, 500)).toBe(500);
  });

  it("con tarifa 100 por m² y mínimo 500, 8 m² cotiza 800", () => {
    expect(cotizar(8, 100, 500)).toBe(800);
  });

  it("redondea al peso entero", () => {
    expect(cotizar(12.5, 3500, 100)).toBe(43750);
    expect(cotizar(0.15, 3, 0)).toBe(0);
  });

  it("no cotiza superficies que no son positivas", () => {
    expect(() => cotizar(0, 100, 500)).toThrow();
    expect(() => cotizar(-4, 100, 500)).toThrow();
  });

  it("acepta solo números en m²", () => {
    expect(parseSuperficie("20")).toEqual({ ok: true, m2: 20 });
    expect(parseSuperficie(" 12,5 ")).toEqual({ ok: true, m2: 12.5 });
    expect(parseSuperficie("20 m²")).toEqual({ ok: true, m2: 20 });
    expect(parseSuperficie("20m2")).toEqual({ ok: true, m2: 20 });
  });

  it.each(["20 m", "20 mts", "4x5", "1.500", "200 pies", "veinte", "0", "-3", ""])(
    "rechaza la entrada ambigua o inválida «%s»",
    (texto) => {
      expect(parseSuperficie(texto).ok).toBe(false);
    },
  );
});

describe("sugerencia por presupuesto", () => {
  it("un estimado igual al tope entra en el rango", () => {
    expect(sugerir(CATALOGO, 30, "parquizacion-inicial", "hasta-150")).toEqual({ tipo: "entra" });
  });

  it("un peso por encima del tope ya no entra", () => {
    const fixture: Catalogo = {
      ...CATALOGO,
      rangos: [{ id: "r", etiqueta: "Hasta 799", tope: 799 }],
      modalidades: [
        { id: "a", orden: 1, nombre: "A", descripcion: "", tarifaPorM2: 100, minimo: 500, plazo: "", requiereJardinExistente: false },
      ],
    };
    expect(sugerir(fixture, 8, "a", "r")).toEqual({ tipo: "sin-alternativa" });
  });

  it("no sugiere la renovación, que necesita un jardín existente", () => {
    expect(sugerir(CATALOGO, 40, "diseno-por-etapas", "hasta-150")).toEqual({ tipo: "sin-alternativa" });
  });
});

describe("caso de aceptación", () => {
  it("patio de 20 m² en Diseño por etapas da $ 180.000 y genera PAI-0005", () => {
    const r = confirmarPedido(crearSemilla(), comando(), ctx);
    expect(r.tipo).toBe("aplicado");
    if (r.tipo !== "aplicado") return;
    expect(r.pedido.codigo).toBe("PAI-0005");
    expect(r.pedido.estimado).toBe(180000);
    expect(r.pedido.estado).toBe("Nuevo");
    expect(r.pedido.fecha).toBe(AHORA);
    expect(r.pedido).toMatchObject({ superficieM2: 20, unidad: "m2", tarifaPorM2: 9000, minimo: 180000 });
    expect(r.estado.revision).toBe(6);
  });

  it("con presupuesto «hasta $ 150.000» sugiere Parquización inicial", () => {
    const s = sugerir(CATALOGO, 20, "diseno-por-etapas", "hasta-150");
    expect(s.tipo).toBe("alternativa");
    if (s.tipo !== "alternativa") return;
    expect(s.modalidad.id).toBe("parquizacion-inicial");
    expect(s.estimado).toBe(100000);
  });

  it("el precio queda congelado aunque cambie el catálogo", () => {
    const r = confirmarPedido(crearSemilla(), comando(), ctx);
    if (r.tipo !== "aplicado") throw new Error("no aplicó");
    const caro: Catalogo = {
      ...CATALOGO,
      version: "2027-01",
      modalidades: CATALOGO.modalidades.map((m) => ({ ...m, tarifaPorM2: m.tarifaPorM2 * 2, minimo: m.minimo * 2 })),
    };
    const r2 = confirmarPedido(r.estado, comando({ id: "op-2", revisionEsperada: 6 }), { ahora: AHORA, catalogo: caro });
    if (r2.tipo !== "aplicado") throw new Error("no aplicó");
    expect(r2.estado.entidades.pedidos.find((p) => p.codigo === "PAI-0005")?.estimado).toBe(180000);
    expect(r2.pedido.estimado).toBe(360000);
    expect(r2.pedido.codigo).toBe("PAI-0006");
  });
});

describe("semilla", () => {
  it("trae 6 comandos, 5 aplicados con revisiones consecutivas y 1 rechazado sin evento", () => {
    const s = crearSemilla();
    const aplicados = s.comandos.filter((c) => c.resultado === "aplicado");
    expect(s.comandos).toHaveLength(6);
    expect(aplicados.map((c) => c.revisionResultante)).toEqual([1, 2, 3, 4, 5]);
    const rechazado = s.comandos.find((c) => c.resultado === "rechazado");
    expect(s.eventos.filter((e) => e.comandoId === rechazado?.id)).toHaveLength(0);
    expect(s.revision).toBe(5);
  });

  it("trae una propuesta pendiente y otra rechazada, creadas y revisadas por actores distintos", () => {
    const s = crearSemilla();
    expect(s.entidades.propuestas.map((p) => p.decision).sort()).toEqual(["pendiente", "rechazada"]);
    const rechazada = s.entidades.propuestas.find((p) => p.decision === "rechazada");
    expect(rechazada?.decisorId).not.toBe(rechazada?.creadorId);
    expect(s.entidades.pedidos.find((p) => p.id === "pedido-0003")?.superficieM2).toBe(35);
  });

  it("es una copia válida", () => {
    expect(leerCopia(JSON.stringify(crearSemilla())).ok).toBe(true);
  });
});

describe("idempotencia y conflictos", () => {
  it("el mismo comando dos veces produce un único efecto y el mismo resultado", () => {
    const r1 = confirmarPedido(crearSemilla(), comando(), ctx);
    if (r1.tipo !== "aplicado") throw new Error("no aplicó");
    const r2 = confirmarPedido(r1.estado, comando(), ctx);
    expect(r2.tipo).toBe("aplicado");
    if (r2.tipo !== "aplicado") return;
    expect(r2.repetido).toBe(true);
    expect(r2.pedido).toEqual(r1.pedido);
    expect(r2.estado).toBe(r1.estado);
    expect(r2.estado.entidades.pedidos).toHaveLength(5);
  });

  it("el mismo id con otros datos se rechaza sin tocar el estado", () => {
    const r1 = confirmarPedido(crearSemilla(), comando(), ctx);
    if (r1.tipo !== "aplicado") throw new Error("no aplicó");
    const antes = JSON.stringify(r1.estado);
    const r2 = confirmarPedido(r1.estado, comando({ datos: { ...patio, superficie: "25" } }), ctx);
    expect(r2.tipo).toBe("id-reutilizado");
    expect(JSON.stringify(r1.estado)).toBe(antes);
  });

  it("una revisión esperada vieja da conflicto explícito y ninguna escritura", () => {
    const estado = crearSemilla();
    const antes = JSON.stringify(estado);
    const r = confirmarPedido(estado, comando({ revisionEsperada: 4 }), ctx);
    expect(r).toMatchObject({ tipo: "conflicto", revisionVigente: 5 });
    expect(JSON.stringify(estado)).toBe(antes);
  });

  it("datos inválidos explican qué falta y no consumen numeración", () => {
    const estado = crearSemilla();
    const r = confirmarPedido(estado, comando({ datos: { ...patio, superficie: "20 m", email: "" } }), ctx);
    expect(r.tipo).toBe("invalido");
    if (r.tipo !== "invalido") return;
    expect(Object.keys(r.errores).sort()).toEqual(["email", "superficie"]);
    const ok = confirmarPedido(estado, comando(), ctx);
    expect(ok.tipo === "aplicado" && ok.pedido.codigo).toBe("PAI-0005");
  });
});

describe("persistencia", () => {
  it("carga la semilla solo si la clave no existe", () => {
    const m = memoria();
    expect(cargar(m.adaptador, crearSemilla)).toMatchObject({ tipo: "listo", origen: "semilla" });
    expect(m.escrituras()).toBe(1);
    const r = confirmarPedido(crearSemilla(), comando(), ctx);
    if (r.tipo !== "aplicado") throw new Error("no aplicó");
    guardar(m.adaptador, r.estado);
    const otra = cargar(m.adaptador, crearSemilla);
    expect(otra.tipo === "listo" && otra.origen).toBe("guardado");
    expect(otra.tipo === "listo" && otra.estado.entidades.pedidos).toHaveLength(5);
  });

  it("si falla el guardado queda el estado anterior y reintentar guarda una sola operación", () => {
    const m = memoria();
    const inicial = cargar(m.adaptador, crearSemilla);
    if (inicial.tipo !== "listo") throw new Error("no cargó");
    const antes = m.datos.get(CLAVE_ESTADO);
    const r = confirmarPedido(inicial.estado, comando(), ctx);
    if (r.tipo !== "aplicado") throw new Error("no aplicó");

    m.romper(true);
    expect(guardar(m.adaptador, r.estado).ok).toBe(false);
    expect(m.datos.get(CLAVE_ESTADO)).toBe(antes);

    m.romper(false);
    const vigente = cargar(m.adaptador, crearSemilla);
    if (vigente.tipo !== "listo") throw new Error("no cargó");
    const reintento = confirmarPedido(vigente.estado, comando(), ctx);
    if (reintento.tipo !== "aplicado") throw new Error("no aplicó");
    expect(guardar(m.adaptador, reintento.estado).ok).toBe(true);
    const final = cargar(m.adaptador, crearSemilla);
    if (final.tipo !== "listo") throw new Error("no cargó");
    expect(final.estado.entidades.pedidos.map((p) => p.codigo)).toEqual(["PAI-0001", "PAI-0002", "PAI-0003", "PAI-0004", "PAI-0005"]);
    expect(final.estado.comandos.filter((c) => c.id === "op-1")).toHaveLength(1);
  });

  it("migrar una copia v1 conserva ids y cantidades", () => {
    const semilla = crearSemilla();
    const v1 = JSON.stringify({ schemaVersion: 1, entidades: semilla.entidades });
    const m = memoria({ [CLAVE_ESTADO]: v1 });
    const r = cargar(m.adaptador, crearSemilla);
    expect(r.tipo).toBe("listo");
    if (r.tipo !== "listo") return;
    expect(r.origen).toBe("migrado");
    expect(r.estado).toMatchObject({ schemaVersion: 2, revision: 1, eventos: [], comandos: [] });
    expect(r.estado.entidades).toEqual(semilla.entidades);
    expect(JSON.parse(m.datos.get(CLAVE_ESTADO) ?? "{}")).toMatchObject({ schemaVersion: 2, revision: 1 });
  });

  it("rechaza copias truncadas, desconocidas, con ids duplicados o referencias rotas sin tocar lo guardado", () => {
    const s = crearSemilla();
    const duplicada = { ...s, entidades: { ...s.entidades, pedidos: [...s.entidades.pedidos, s.entidades.pedidos[0]] } };
    const rota = { ...s, entidades: { ...s.entidades, propuestas: s.entidades.propuestas.map((p) => ({ ...p, pedidoId: "pedido-9999" })) } };
    const malas = [
      JSON.stringify(s).slice(0, 400),
      JSON.stringify({ ...s, schemaVersion: 7 }),
      JSON.stringify(duplicada),
      JSON.stringify(rota),
      JSON.stringify({ schemaVersion: 1, entidades: { pedidos: s.entidades.pedidos } }),
    ];
    for (const texto of malas) {
      expect(leerCopia(texto).ok).toBe(false);
      const m = memoria({ [CLAVE_ESTADO]: texto });
      expect(cargar(m.adaptador, crearSemilla).tipo).toBe("error");
      expect(m.datos.get(CLAVE_ESTADO)).toBe(texto);
      expect(m.escrituras()).toBe(0);
    }
  });
});

describe("conciliación", () => {
  it("los totales reconstruidos desde eventos coinciden con las fichas", () => {
    const r = confirmarPedido(crearSemilla(), comando(), ctx);
    if (r.tipo !== "aplicado") throw new Error("no aplicó");
    const c = conciliar(r.estado);
    expect(c.eventos).toEqual({ cantidad: 5, total: 1285000 });
    expect(c.fichas).toEqual(c.eventos);
    expect(c.coincide).toBe(true);
    expect(c.promedio).toBe(257000);
  });

  it("muestra la diferencia de una copia migrada sin eventos en vez de ocultarla", () => {
    const leida = leerCopia(JSON.stringify({ schemaVersion: 1, entidades: crearSemilla().entidades }));
    if (!leida.ok) throw new Error("no leyó");
    const c = conciliar(leida.estado);
    expect(c.coincide).toBe(false);
    expect(c.diferencia).toEqual({ cantidad: 4, total: 1105000 });
    expect(c.sinEvento).toEqual(["PAI-0001", "PAI-0002", "PAI-0003", "PAI-0004"]);
  });

  it("sin pedidos el promedio es «sin datos», no cero", () => {
    const s = crearSemilla();
    const vacio = { ...s, entidades: { ...s.entidades, pedidos: [], propuestas: [] }, eventos: [], comandos: [] };
    expect(conciliar(vacio).promedio).toBeNull();
  });
});

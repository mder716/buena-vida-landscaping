// Cálculos y validaciones puras: sin React, sin reloj y sin almacenamiento.
import type { Catalogo, Modalidad } from "./catalogo";

export type Superficie = { ok: true; m2: number } | { ok: false; motivo: string };

const SUPERFICIE_VALIDA = /^(\d{1,5})(?:,(\d{1,2}))?(?:\s?m(?:2|²))?$/i;

/**
 * Acepta solo un número positivo en m², con coma decimal opcional ("20", "12,5", "20 m²").
 * Rechaza unidades o formatos ambiguos: "20 m", "4x5", "1.500", "200 pies".
 */
export function parseSuperficie(texto: string): Superficie {
  const limpio = texto.trim();
  if (limpio === "") return { ok: false, motivo: "Decinos cuántos m² tiene el espacio." };
  const partes = SUPERFICIE_VALIDA.exec(limpio);
  if (!partes) {
    return {
      ok: false,
      motivo:
        "Escribí solo el número en m², con coma si lleva decimales (por ejemplo 20 o 12,5). No usamos otras unidades ni medidas como 4x5.",
    };
  }
  const m2 = Number(`${partes[1]}.${partes[2] ?? "0"}`);
  if (!(m2 > 0)) return { ok: false, motivo: "La superficie tiene que ser mayor a cero." };
  return { ok: true, m2 };
}

/** Importe en pesos enteros: m² × tarifa, redondeado al peso, nunca por debajo del mínimo. */
export function cotizar(m2: number, tarifaPorM2: number, minimo: number): number {
  if (!Number.isFinite(m2) || m2 <= 0) throw new Error("La superficie debe ser positiva.");
  return Math.max(minimo, Math.round(m2 * tarifaPorM2));
}

export type Sugerencia =
  | { tipo: "entra" }
  | { tipo: "alternativa"; modalidad: Modalidad; estimado: number }
  | { tipo: "sin-alternativa" };

/**
 * Si el estimado supera el tope del rango (el tope es inclusivo), propone la primera
 * etapa del camino que sí entra. La renovación no se sugiere: pide un jardín ya armado.
 */
export function sugerir(
  catalogo: Catalogo,
  m2: number,
  modalidadId: string,
  rangoId: string,
): Sugerencia {
  const elegida = catalogo.modalidades.find((m) => m.id === modalidadId);
  const rango = catalogo.rangos.find((r) => r.id === rangoId);
  if (!elegida || !rango || rango.tope === null) return { tipo: "entra" };
  const tope = rango.tope;
  if (cotizar(m2, elegida.tarifaPorM2, elegida.minimo) <= tope) return { tipo: "entra" };
  const candidatas = [...catalogo.modalidades]
    .filter((m) => m.id !== elegida.id && !m.requiereJardinExistente)
    .sort((a, b) => a.orden - b.orden);
  for (const modalidad of candidatas) {
    const estimado = cotizar(m2, modalidad.tarifaPorM2, modalidad.minimo);
    if (estimado <= tope) return { tipo: "alternativa", modalidad, estimado };
  }
  return { tipo: "sin-alternativa" };
}

export function formatoPesos(importe: number): string {
  return `$ ${Math.round(importe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

export function formatoM2(m2: number): string {
  return `${m2.toString().replace(".", ",")} m²`;
}

export interface DatosPedido {
  espacio: string;
  superficie: string;
  modalidadId: string;
  presupuestoId: string;
  barrio: string;
  email: string;
  visita: boolean;
}

export type Campo = "espacio" | "superficie" | "modalidadId" | "presupuestoId" | "barrio" | "email";
export type Errores = Partial<Record<Campo, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validarDatos(catalogo: Catalogo, datos: DatosPedido): Errores {
  const errores: Errores = {};
  if (!catalogo.espacios.includes(datos.espacio)) errores.espacio = "Elegí qué tipo de espacio es.";
  const superficie = parseSuperficie(datos.superficie);
  if (!superficie.ok) errores.superficie = superficie.motivo;
  if (!catalogo.modalidades.some((m) => m.id === datos.modalidadId))
    errores.modalidadId = "Elegí por qué etapa te gustaría empezar.";
  if (!catalogo.rangos.some((r) => r.id === datos.presupuestoId))
    errores.presupuestoId = "Elegí un rango de presupuesto; es solo para orientarnos.";
  const barrio = datos.barrio.trim();
  if (barrio.length < 2) errores.barrio = "Contanos en qué barrio queda.";
  else if (barrio.length > 60) errores.barrio = "El barrio puede tener hasta 60 caracteres.";
  const email = datos.email.trim();
  if (email === "") errores.email = "Dejanos un email para mandarte la propuesta.";
  else if (email.length > 254 || !EMAIL.test(email))
    errores.email = "Revisá el email: tiene que ser del estilo nombre@dominio.com.";
  return errores;
}

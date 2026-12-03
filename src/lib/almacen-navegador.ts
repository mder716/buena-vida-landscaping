import { useCallback, useEffect, useState } from "react";

import { CLAVE_ESTADO, cargar, type Adaptador, type Carga } from "@/domain/almacen";
import { crearSemilla } from "@/domain/semilla";

export const CLAVE_FALLO = "buena-vida-paisajismo.simular-fallo";

/** localStorage real, con un interruptor de demo para ensayar el fallo de guardado. */
export const navegador: Adaptador = {
  getItem: (clave) => window.localStorage.getItem(clave),
  setItem: (clave, valor) => {
    if (clave === CLAVE_ESTADO && window.sessionStorage.getItem(CLAVE_FALLO) === "1") {
      throw new Error("Fallo de guardado simulado");
    }
    window.localStorage.setItem(clave, valor);
  },
};

export function leerVigente(): Carga {
  return cargar(navegador, crearSemilla);
}

/** Estado de dominio del navegador; null mientras todavía no se leyó (SSR y primer render). */
export function useAlmacen() {
  const [carga, setCarga] = useState<Carga | null>(null);
  const recargar = useCallback(() => {
    const vigente = leerVigente();
    setCarga(vigente);
    return vigente;
  }, []);

  useEffect(() => {
    recargar();
    const alCambiar = (evento: StorageEvent) => {
      if (evento.key === CLAVE_ESTADO || evento.key === null) recargar();
    };
    window.addEventListener("storage", alCambiar);
    return () => window.removeEventListener("storage", alCambiar);
  }, [recargar]);

  return { carga, recargar };
}

const FORMATO_FECHA = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatoFecha(iso: string): string {
  return FORMATO_FECHA.format(new Date(iso));
}

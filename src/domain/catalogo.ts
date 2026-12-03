// Configuración vigente. Los pedidos confirmados guardan su propia instantánea
// de tarifa y mínimo, así que cambiar estos valores no altera el historial.

export interface Modalidad {
  id: string;
  orden: number;
  nombre: string;
  descripcion: string;
  tarifaPorM2: number;
  minimo: number;
  plazo: string;
  /** Solo aplica sobre un jardín que ya existe: no se sugiere como alternativa. */
  requiereJardinExistente: boolean;
}

export interface RangoPresupuesto {
  id: string;
  etiqueta: string;
  /** Tope inclusivo en pesos; null si no tiene techo. */
  tope: number | null;
}

export interface Catalogo {
  version: string;
  modalidades: readonly Modalidad[];
  rangos: readonly RangoPresupuesto[];
  espacios: readonly string[];
}

export const CATALOGO: Catalogo = {
  version: "2026-12",
  modalidades: [
    {
      id: "parquizacion-inicial",
      orden: 1,
      nombre: "Parquización inicial",
      descripcion: "Limpieza, tierra, césped y canteros base.",
      tarifaPorM2: 5000,
      minimo: 100000,
      plazo: "De 1 a 2 semanas",
      requiereJardinExistente: false,
    },
    {
      id: "diseno-por-etapas",
      orden: 2,
      nombre: "Diseño por etapas",
      descripcion: "Plano del espacio y plantación en hasta tres etapas.",
      tarifaPorM2: 9000,
      minimo: 180000,
      plazo: "2 semanas por etapa",
      requiereJardinExistente: false,
    },
    {
      id: "renovacion-de-temporada",
      orden: 3,
      nombre: "Renovación de temporada",
      descripcion: "Recambio de plantas de estación sobre un jardín existente.",
      tarifaPorM2: 3500,
      minimo: 100000,
      plazo: "1 semana",
      requiereJardinExistente: true,
    },
  ],
  rangos: [
    { id: "hasta-150", etiqueta: "Hasta $ 150.000", tope: 150000 },
    { id: "150-400", etiqueta: "De $ 150.000 a $ 400.000", tope: 400000 },
    { id: "mas-400", etiqueta: "Más de $ 400.000", tope: null },
  ],
  espacios: ["Patio", "Jardín", "Balcón", "Terraza", "Frente", "Otro"],
};

export const ZONA_HORARIA = "America/Argentina/Buenos_Aires";
export const ATENCION = "Martes a domingo de 9 a 18";

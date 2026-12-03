import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { CLAVE_BORRADOR, guardar } from "@/domain/almacen";
import { CATALOGO } from "@/domain/catalogo";
import { ACTOR_VISITANTE, type Borrador, type Pedido } from "@/domain/modelo";
import { confirmarPedido } from "@/domain/motor";
import {
  cotizar,
  formatoM2,
  formatoPesos,
  parseSuperficie,
  sugerir,
  validarDatos,
  type Campo,
  type DatosPedido,
  type Errores,
} from "@/domain/reglas";
import { formatoFecha, leerVigente, navegador, useAlmacen } from "@/lib/almacen-navegador";

import { Flor, Hojita } from "./Hojas";

const VACIO: DatosPedido = {
  espacio: "",
  superficie: "",
  modalidadId: "",
  presupuestoId: "",
  barrio: "",
  email: "",
  visita: false,
};

const ETIQUETAS: Record<Campo, string> = {
  espacio: "Tipo de espacio",
  superficie: "Superficie",
  modalidadId: "Etapa para empezar",
  presupuestoId: "Presupuesto",
  barrio: "Barrio",
  email: "Email",
};

const ORDEN: Campo[] = ["espacio", "superficie", "modalidadId", "presupuestoId", "barrio", "email"];

function nuevoId(prefijo: string) {
  return `${prefijo}-${crypto.randomUUID()}`;
}

function leerBorrador(): Borrador | null {
  try {
    const texto = window.localStorage.getItem(CLAVE_BORRADOR);
    if (!texto) return null;
    const b = JSON.parse(texto) as Partial<Borrador>;
    const d = b.datos;
    if (
      typeof b.id !== "string" ||
      typeof b.operacionId !== "string" ||
      typeof b.revisionEsperada !== "number" ||
      typeof b.catalogoVersion !== "string" ||
      typeof b.actualizadoEn !== "string" ||
      !d ||
      [d.espacio, d.superficie, d.modalidadId, d.presupuestoId, d.barrio, d.email].some((v) => typeof v !== "string") ||
      typeof d.visita !== "boolean"
    ) {
      return null;
    }
    return b as Borrador;
  } catch {
    return null;
  }
}

function recordarBorrador(borrador: Borrador | null) {
  // El borrador es una comodidad: si no se puede guardar, sigue vivo en esta pantalla.
  try {
    if (borrador) window.localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(borrador));
    else window.localStorage.removeItem(CLAVE_BORRADOR);
  } catch {
    /* sin almacenamiento disponible */
  }
}

function estimar(datos: DatosPedido) {
  const superficie = parseSuperficie(datos.superficie);
  const modalidad = CATALOGO.modalidades.find((m) => m.id === datos.modalidadId);
  if (!superficie.ok || !modalidad) return null;
  const importe = cotizar(superficie.m2, modalidad.tarifaPorM2, modalidad.minimo);
  return {
    m2: superficie.m2,
    modalidad,
    importe,
    porMinimo: importe === modalidad.minimo && superficie.m2 * modalidad.tarifaPorM2 < modalidad.minimo,
    sugerencia: datos.presupuestoId
      ? sugerir(CATALOGO, superficie.m2, modalidad.id, datos.presupuestoId)
      : ({ tipo: "entra" } as const),
  };
}

export function FormularioPedido() {
  const { carga, recargar } = useAlmacen();
  const [paso, setPaso] = useState<"formulario" | "revision" | "exito">("formulario");
  const [datos, setDatos] = useState<DatosPedido>(VACIO);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmado, setConfirmado] = useState<Pedido | null>(null);
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const resumenErrores = useRef<HTMLDivElement>(null);
  const uid = useId();
  const id = (campo: string) => `${uid}-${campo}`;

  // Recupera un borrador que haya quedado a medio revisar.
  useEffect(() => {
    const previo = leerBorrador();
    if (!previo) return;
    setDatos(previo.datos);
    setBorrador(previo);
    if (previo.catalogoVersion !== CATALOGO.version) {
      setAviso("Los precios de ejemplo cambiaron desde tu última visita. Repasá el estimado antes de confirmar.");
    }
  }, []);

  useEffect(() => {
    if (paso === "formulario") return;
    titulo.current?.focus({ preventScroll: true });
    titulo.current?.scrollIntoView({ block: "start" });
  }, [paso]);

  function cambiar(parcial: Partial<DatosPedido>) {
    const siguientes = { ...datos, ...parcial };
    setDatos(siguientes);
    if (borrador) {
      const actualizado = { ...borrador, datos: siguientes, actualizadoEn: new Date().toISOString() };
      setBorrador(actualizado);
      recordarBorrador(actualizado);
    }
  }

  function revisar(evento: FormEvent) {
    evento.preventDefault();
    setAviso(null);
    const encontrados = validarDatos(CATALOGO, datos);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) {
      requestAnimationFrame(() => resumenErrores.current?.focus());
      return;
    }
    const vigente = carga?.tipo === "listo" ? carga.estado.revision : 0;
    const siguiente: Borrador = {
      id: borrador?.id ?? nuevoId("borrador"),
      operacionId: borrador?.operacionId ?? nuevoId("op"),
      catalogoVersion: CATALOGO.version,
      actualizadoEn: new Date().toISOString(),
      revisionEsperada: vigente,
      datos,
    };
    setBorrador(siguiente);
    recordarBorrador(siguiente);
    setPaso("revision");
  }

  function confirmar() {
    if (enCurso.current || !borrador) return;
    enCurso.current = true;
    setGuardando(true);
    setAviso(null);
    try {
      const vigente = leerVigente();
      if (vigente.tipo === "error") {
        setAviso(`${vigente.motivo} Tu pedido sigue acá, sin enviar.`);
        return;
      }
      const resultado = confirmarPedido(
        vigente.estado,
        { id: borrador.operacionId, actorId: ACTOR_VISITANTE, revisionEsperada: borrador.revisionEsperada, datos },
        { ahora: new Date().toISOString(), catalogo: CATALOGO },
      );
      if (resultado.tipo === "invalido") {
        setErrores(resultado.errores);
        setAviso(resultado.mensaje);
        setPaso("formulario");
        return;
      }
      if (resultado.tipo === "conflicto") {
        const actualizado = { ...borrador, revisionEsperada: resultado.revisionVigente, actualizadoEn: new Date().toISOString() };
        setBorrador(actualizado);
        recordarBorrador(actualizado);
        recargar();
        setAviso(resultado.mensaje);
        return;
      }
      if (resultado.tipo === "id-reutilizado") {
        const actualizado = { ...borrador, operacionId: nuevoId("op"), revisionEsperada: vigente.estado.revision };
        setBorrador(actualizado);
        recordarBorrador(actualizado);
        setAviso(resultado.mensaje);
        return;
      }
      if (!resultado.repetido) {
        // Primero se guarda; el éxito se muestra recién después.
        const guardado = guardar(navegador, resultado.estado);
        if (!guardado.ok) {
          setAviso(guardado.motivo);
          return;
        }
      }
      recordarBorrador(null);
      setBorrador(null);
      setConfirmado(resultado.pedido);
      setDatos(VACIO);
      setErrores({});
      recargar();
      setPaso("exito");
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  const estimado = estimar(datos);
  const camposConError = ORDEN.filter((c) => errores[c]);
  const describe = (campo: Campo, extra?: string) =>
    [errores[campo] ? id(`${campo}-error`) : null, extra ?? null].filter(Boolean).join(" ") || undefined;

  if (paso === "exito" && confirmado) {
    return (
      <div className="tarjeta relative overflow-hidden p-6 sm:p-10" role="status">
        <Flor className="absolute -right-6 -top-6 h-28 w-28 opacity-90" />
        <p className="sobrelinea">Pedido guardado</p>
        <h3 ref={titulo} tabIndex={-1} className="mt-2 pr-16 text-3xl sm:text-4xl">
          ¡Listo! Ya tenemos los datos de tu espacio.
        </h3>
        <p className="mt-3 max-w-prose text-muted-foreground">
          Con esto el vivero arma una propuesta concreta y te la manda a {confirmado.email}. No hace falta que hagas
          nada más.
        </p>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <Dato etiqueta="Código" valor={confirmado.codigo} destacado />
          <Dato etiqueta="Modalidad" valor={confirmado.modalidadNombre} />
          <Dato etiqueta="Estimado de ejemplo" valor={formatoPesos(confirmado.estimado)} destacado />
          <Dato etiqueta="Visita al espacio" valor={confirmado.visita ? "Sí, pediste visita" : "No pediste visita"} />
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">
          Guardado el {formatoFecha(confirmado.fecha)} · Estado: {confirmado.estado}
        </p>
        <button type="button" className="btn btn-ghost mt-6" onClick={() => { setConfirmado(null); setPaso("formulario"); }}>
          Cargar otro espacio
        </button>
      </div>
    );
  }

  if (paso === "revision" && borrador && estimado) {
    const rango = CATALOGO.rangos.find((r) => r.id === datos.presupuestoId);
    const sugerencia = estimado.sugerencia;
    return (
      <div className="tarjeta p-6 sm:p-10">
        <p className="sobrelinea">Paso 2 de 2 · Revisión</p>
        <h3 ref={titulo} tabIndex={-1} className="mt-2 text-3xl sm:text-4xl">
          Repasá tu pedido antes de enviarlo
        </h3>
        <p className="mt-2 text-muted-foreground">
          Todavía no guardamos nada ni te asignamos código. Si algo no está bien, volvé y corregilo: no se pierde lo
          que escribiste.
        </p>

        {aviso && (
          <div role="alert" className="mt-5 rounded-2xl border border-destructive bg-coral-soft p-4 font-semibold">
            {aviso}
          </div>
        )}

        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <Dato etiqueta="Espacio" valor={datos.espacio} />
          <Dato etiqueta="Superficie" valor={formatoM2(estimado.m2)} />
          <Dato etiqueta="Etapa para empezar" valor={estimado.modalidad.nombre} />
          <Dato etiqueta="Plazo de ejemplo" valor={estimado.modalidad.plazo} />
          <Dato etiqueta="Presupuesto" valor={rango?.etiqueta ?? ""} />
          <Dato etiqueta="Barrio" valor={datos.barrio.trim()} />
          <Dato etiqueta="Email" valor={datos.email.trim()} />
          <Dato etiqueta="Fecha del pedido" valor={formatoFecha(new Date().toISOString())} />
        </dl>

        <div className="mt-6 rounded-2xl bg-secondary p-5">
          <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Estimado de ejemplo</p>
          <p className="font-display text-4xl">{formatoPesos(estimado.importe)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatoM2(estimado.m2)} × {formatoPesos(estimado.modalidad.tarifaPorM2)} por m², con un mínimo de{" "}
            {formatoPesos(estimado.modalidad.minimo)}.{estimado.porMinimo ? " En tu caso aplica el mínimo." : ""}
          </p>
          {sugerencia.tipo === "alternativa" && (
            <div className="mt-4 border-t border-border pt-4">
              <p>
                Para un presupuesto de «{rango?.etiqueta.toLowerCase()}», podés empezar por{" "}
                <strong>{sugerencia.modalidad.nombre}</strong> ({formatoPesos(sugerencia.estimado)}) y sumar el resto
                más adelante.
              </p>
              <button
                type="button"
                className="btn btn-ghost mt-3"
                onClick={() => cambiar({ modalidadId: sugerencia.modalidad.id })}
              >
                Empezar por {sugerencia.modalidad.nombre}
              </button>
            </div>
          )}
          {sugerencia.tipo === "sin-alternativa" && (
            <p className="mt-4 border-t border-border pt-4">
              El estimado queda por encima de ese presupuesto. Mandalo igual: el vivero te va a proponer cómo
              repartirlo en etapas más chicas.
            </p>
          )}
        </div>

        <label className="opcion mt-5">
          <input type="checkbox" checked={datos.visita} onChange={(e) => cambiar({ visita: e.target.checked })} />
          <span>
            <span className="font-bold">Quiero que vengan a ver el espacio</span>
            <span className="block text-sm text-muted-foreground">Podés cambiarlo acá mismo antes de confirmar.</span>
          </span>
        </label>

        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <button type="button" className="btn btn-ghost" onClick={() => { setAviso(null); setPaso("formulario"); }}>
            Volver a editar
          </button>
          <button type="button" className="btn btn-coral" onClick={confirmar} disabled={guardando}>
            {guardando ? "Guardando…" : "Confirmar y enviar"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="tarjeta p-6 sm:p-10" onSubmit={revisar} noValidate>
      <p className="sobrelinea">Paso 1 de 2 · Tu espacio</p>
      <h3 className="mt-2 text-3xl sm:text-4xl">Contanos cómo es</h3>
      <p className="mt-2 text-muted-foreground">
        Son seis datos. Antes de enviar vas a ver un resumen con el estimado.
      </p>

      {carga?.tipo === "error" && (
        <div role="alert" className="mt-5 rounded-2xl border border-destructive bg-coral-soft p-4">
          <p className="font-bold">{carga.motivo}</p>
          <p className="text-sm">
            No tocamos nada de lo guardado. Podés restaurar una copia desde el{" "}
            <a className="font-bold underline" href="/registro">registro de la demo</a>.
          </p>
        </div>
      )}
      {carga?.tipo === "listo" && carga.aviso && (
        <p role="alert" className="mt-5 rounded-2xl bg-coral-soft p-4 text-sm">{carga.aviso}</p>
      )}
      {aviso && (
        <div role="alert" className="mt-5 rounded-2xl border border-destructive bg-coral-soft p-4 font-semibold">
          {aviso}
        </div>
      )}
      {camposConError.length > 0 && (
        <div
          ref={resumenErrores}
          tabIndex={-1}
          role="alert"
          className="mt-5 rounded-2xl border border-destructive bg-coral-soft p-4"
        >
          <p className="font-bold">
            {camposConError.length === 1 ? "Falta revisar un dato:" : `Faltan revisar ${camposConError.length} datos:`}
          </p>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {camposConError.map((campo) => (
              <li key={campo}>
                <a className="underline" href={`#${id(campo)}`}>
                  {ETIQUETAS[campo]}
                </a>
                : {errores[campo]}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-7 grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor={id("espacio")} className="font-bold">
            ¿Qué espacio es?
          </label>
          <select
            id={id("espacio")}
            className="campo mt-1.5"
            value={datos.espacio}
            onChange={(e) => cambiar({ espacio: e.target.value })}
            aria-invalid={Boolean(errores.espacio)}
            aria-describedby={describe("espacio")}
          >
            <option value="">Elegí una opción</option>
            {CATALOGO.espacios.map((espacio) => (
              <option key={espacio}>{espacio}</option>
            ))}
          </select>
          <ErrorCampo id={id("espacio-error")} texto={errores.espacio} />
        </div>

        <div>
          <label htmlFor={id("superficie")} className="font-bold">
            Superficie en m²
          </label>
          <input
            id={id("superficie")}
            className="campo mt-1.5"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Por ejemplo: 20"
            value={datos.superficie}
            onChange={(e) => cambiar({ superficie: e.target.value })}
            aria-invalid={Boolean(errores.superficie)}
            aria-describedby={describe("superficie", id("superficie-ayuda"))}
          />
          <p id={id("superficie-ayuda")} className="mt-1 text-sm text-muted-foreground">
            Solo el número, en metros cuadrados. Si es aproximado, también sirve.
          </p>
          <ErrorCampo id={id("superficie-error")} texto={errores.superficie} />
        </div>
      </div>

      <fieldset className="mt-7" id={id("modalidadId")} aria-describedby={describe("modalidadId")}>
        <legend className="font-bold">¿Por qué etapa te gustaría empezar?</legend>
        <div className="mt-2 grid gap-3 lg:grid-cols-3">
          {CATALOGO.modalidades.map((m) => (
            <label key={m.id} className="opcion">
              <input
                type="radio"
                name={id("modalidad")}
                value={m.id}
                checked={datos.modalidadId === m.id}
                onChange={() => cambiar({ modalidadId: m.id })}
              />
              <span>
                <span className="font-bold">{m.nombre}</span>
                <span className="block text-sm text-muted-foreground">{m.descripcion}</span>
                <span className="mt-1 block text-sm">
                  {formatoPesos(m.tarifaPorM2)} por m² · mínimo {formatoPesos(m.minimo)}
                </span>
              </span>
            </label>
          ))}
        </div>
        <ErrorCampo id={id("modalidadId-error")} texto={errores.modalidadId} />
      </fieldset>

      <fieldset className="mt-7" id={id("presupuestoId")} aria-describedby={describe("presupuestoId")}>
        <legend className="font-bold">¿Con cuánto contás para arrancar?</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          {CATALOGO.rangos.map((r) => (
            <label key={r.id} className="opcion">
              <input
                type="radio"
                name={id("presupuesto")}
                value={r.id}
                checked={datos.presupuestoId === r.id}
                onChange={() => cambiar({ presupuestoId: r.id })}
              />
              <span className="font-bold">{r.etiqueta}</span>
            </label>
          ))}
        </div>
        <ErrorCampo id={id("presupuestoId-error")} texto={errores.presupuestoId} />
      </fieldset>

      <div aria-live="polite" className="mt-6">
        {estimado && (
          <div className="flex gap-4 rounded-2xl bg-secondary p-5">
            <Hojita className="hidden h-16 w-10 flex-none sm:block" />
            <div>
              <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Estimado de ejemplo</p>
              <p className="font-display text-3xl">{formatoPesos(estimado.importe)}</p>
              <p className="text-sm text-muted-foreground">
                {estimado.porMinimo
                  ? `Para ${formatoM2(estimado.m2)} aplica el mínimo de ${estimado.modalidad.nombre}.`
                  : `${formatoM2(estimado.m2)} × ${formatoPesos(estimado.modalidad.tarifaPorM2)} por m².`}
              </p>
              {estimado.sugerencia.tipo === "alternativa" && (
                <p className="mt-2">
                  Con ese presupuesto podés empezar por <strong>{estimado.sugerencia.modalidad.nombre}</strong> (
                  {formatoPesos(estimado.sugerencia.estimado)}) y seguir después.
                </p>
              )}
              {estimado.sugerencia.tipo === "sin-alternativa" && (
                <p className="mt-2">
                  Queda por encima de ese presupuesto, pero mandalo igual: lo repartimos en etapas más chicas.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="mt-7 grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor={id("barrio")} className="font-bold">
            Barrio
          </label>
          <input
            id={id("barrio")}
            className="campo mt-1.5"
            autoComplete="address-level2"
            maxLength={60}
            value={datos.barrio}
            onChange={(e) => cambiar({ barrio: e.target.value })}
            aria-invalid={Boolean(errores.barrio)}
            aria-describedby={describe("barrio")}
          />
          <ErrorCampo id={id("barrio-error")} texto={errores.barrio} />
        </div>
        <div>
          <label htmlFor={id("email")} className="font-bold">
            Email
          </label>
          <input
            id={id("email")}
            type="email"
            className="campo mt-1.5"
            autoComplete="email"
            maxLength={254}
            value={datos.email}
            onChange={(e) => cambiar({ email: e.target.value })}
            aria-invalid={Boolean(errores.email)}
            aria-describedby={describe("email")}
          />
          <ErrorCampo id={id("email-error")} texto={errores.email} />
        </div>
      </div>

      <label className="opcion mt-6">
        <input type="checkbox" checked={datos.visita} onChange={(e) => cambiar({ visita: e.target.checked })} />
        <span>
          <span className="font-bold">Quiero que vengan a ver el espacio</span>
          <span className="block text-sm text-muted-foreground">
            Es opcional. Si no, armamos la propuesta con estos datos.
          </span>
        </span>
      </label>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Todavía no se envía nada: primero lo revisás.</p>
        <button type="submit" className="btn btn-primary" disabled={carga === null || carga.tipo === "error"}>
          Revisar mi pedido
        </button>
      </div>
    </form>
  );
}

function ErrorCampo({ id, texto }: { id: string; texto: string | undefined }) {
  if (!texto) return null;
  return (
    <p id={id} className="mt-1.5 text-sm font-bold text-destructive">
      {texto}
    </p>
  );
}

function Dato({ etiqueta, valor, destacado }: { etiqueta: string; valor: string; destacado?: boolean }) {
  return (
    <div className="min-w-0 border-b border-border pb-3">
      <dt className="text-sm font-bold uppercase tracking-wider text-muted-foreground">{etiqueta}</dt>
      <dd className={`break-words ${destacado ? "font-display text-3xl" : "text-lg"}`}>{valor}</dd>
    </div>
  );
}

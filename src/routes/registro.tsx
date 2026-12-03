import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ChangeEvent, type ReactNode } from "react";

import { guardar, leerCopia, type Lectura } from "@/domain/almacen";
import type { Estado } from "@/domain/modelo";
import { conciliar } from "@/domain/motor";
import { formatoM2, formatoPesos } from "@/domain/reglas";
import { crearSemilla } from "@/domain/semilla";
import { Hojita } from "@/components/landing/Hojas";
import { CLAVE_FALLO, formatoFecha, navegador, useAlmacen } from "@/lib/almacen-navegador";

const TITULO = "Registro de la demo · Buena Vida";
const DESCRIPCION =
  "Pedidos recibidos, historial de operaciones, conciliación y copia de seguridad de la demo de paisajismo de Buena Vida.";

export const Route = createFileRoute("/registro")({
  head: () => ({
    meta: [
      { title: TITULO },
      { name: "description", content: DESCRIPCION },
      { property: "og:title", content: TITULO },
      { property: "og:description", content: DESCRIPCION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Registro,
});

function Registro() {
  const { carga, recargar } = useAlmacen();

  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <Hojita className="h-8 w-5" />
            <span className="font-display text-2xl leading-none">Buena Vida</span>
          </Link>
          <Link to="/" className="btn btn-ghost min-h-11 px-4 py-2 text-sm">
            Volver a la página
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <p className="sobrelinea">Detrás de la página</p>
        <h1 className="mt-2 text-4xl sm:text-5xl">Registro de la demo</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Todo lo que ves acá son datos de ejemplo guardados en este navegador. Las personas que aparecen son
          perfiles de prueba: no hay cuentas ni permisos reales, y dos computadoras no comparten estos datos.
        </p>

        {carga === null && <p className="mt-8">Leyendo los datos guardados…</p>}
        {carga?.tipo === "error" && (
          <div role="alert" className="mt-8 rounded-2xl border border-destructive bg-coral-soft p-5">
            <p className="font-bold">{carga.motivo}</p>
            <p className="mt-1 text-sm">
              No tocamos lo que está guardado ni cargamos datos nuevos por nuestra cuenta. Podés restaurar una copia
              válida o volver a los datos de ejemplo más abajo.
            </p>
            <Problemas lista={carga.detalle} />
          </div>
        )}
        {carga?.tipo === "listo" && <Paneles estado={carga.estado} />}
        {carga !== null && <Copia estado={carga.tipo === "listo" ? carga.estado : null} alCambiar={recargar} />}
      </main>
    </div>
  );
}

function Problemas({ lista }: { lista: string[] }) {
  if (lista.length === 0) return null;
  return (
    <ul className="mt-2 list-disc pl-5 text-sm">
      {lista.slice(0, 6).map((p) => (
        <li key={p}>{p}</li>
      ))}
      {lista.length > 6 && <li>Y {lista.length - 6} más.</li>}
    </ul>
  );
}

function Seccion({ titulo, bajada, children }: { titulo: string; bajada?: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-3xl">{titulo}</h2>
      {bajada && <p className="mt-1 max-w-2xl text-muted-foreground">{bajada}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Par({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{etiqueta}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function Paneles({ estado }: { estado: Estado }) {
  const { pedidos, propuestas, actores } = estado.entidades;
  const actor = (id: string | null) => actores.find((a) => a.id === id)?.nombre ?? "—";
  const codigo = (id: string) => pedidos.find((p) => p.id === id)?.codigo ?? id;
  const c = conciliar(estado);
  const exportada = leerCopia(JSON.stringify(estado));
  const cExport = exportada.ok ? conciliar(exportada.estado).fichas : null;
  const filas = [
    { nombre: "Reconstruido desde los eventos", ...c.eventos },
    { nombre: "Fichas de pedidos", ...c.fichas },
    ...(cExport ? [{ nombre: "Copia para exportar", ...cExport }] : []),
  ];

  return (
    <>
      <Seccion
        titulo="Conciliación"
        bajada="Los totales se vuelven a calcular desde el historial y se comparan con las fichas. No hay contadores guardados aparte."
      >
        <div className="tarjeta p-5 sm:p-6">
          <ul className="divide-y divide-border">
            {filas.map((f) => (
              <li key={f.nombre} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
                <span>{f.nombre}</span>
                <span className="font-bold">
                  {f.cantidad} pedidos · {formatoPesos(f.total)}
                </span>
              </li>
            ))}
            <li className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
              <span>Estimado promedio</span>
              <span className="font-bold">{c.promedio === null ? "Sin datos" : formatoPesos(c.promedio)}</span>
            </li>
          </ul>
          {c.coincide ? (
            <p className="mt-4 rounded-xl bg-secondary p-3 font-bold">Coincide: el historial explica todas las fichas.</p>
          ) : (
            <div role="alert" className="mt-4 rounded-xl border border-destructive bg-coral-soft p-3">
              <p className="font-bold">
                No coincide: hay una diferencia de {c.diferencia.cantidad} pedidos y {formatoPesos(c.diferencia.total)}.
              </p>
              {c.sinEvento.length > 0 && (
                <p className="text-sm">
                  Estos pedidos no tienen evento de origen (pasa con copias viejas, anteriores al historial):{" "}
                  {c.sinEvento.join(", ")}.
                </p>
              )}
            </div>
          )}
          <p className="mt-3 text-sm text-muted-foreground">Revisión actual de los datos: {estado.revision}</p>
        </div>
      </Seccion>

      <Seccion
        titulo={`Pedidos (${pedidos.length})`}
        bajada="Todos quedan en estado «Nuevo»: desde esta página no se cambian. El importe es el que se congeló al confirmar."
      >
        {pedidos.length === 0 && <p>Sin datos.</p>}
        <ul className="grid gap-4 md:grid-cols-2">
          {[...pedidos].reverse().map((p) => (
            <li key={p.id} className="tarjeta p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-2xl">{p.codigo}</h3>
                <span className="rounded-full bg-coral-soft px-3 py-1 text-sm font-bold">{p.estado}</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-[0.95rem]">
                <Par etiqueta="Espacio">
                  {p.espacio} · {formatoM2(p.superficieM2)}
                </Par>
                <Par etiqueta="Modalidad">{p.modalidadNombre}</Par>
                <Par etiqueta="Estimado">{formatoPesos(p.estimado)}</Par>
                <Par etiqueta="Tarifa y mínimo">
                  {formatoPesos(p.tarifaPorM2)}/m² · {formatoPesos(p.minimo)}
                </Par>
                <Par etiqueta="Presupuesto">{p.presupuestoEtiqueta}</Par>
                <Par etiqueta="Visita">{p.visita ? "Sí" : "No"}</Par>
                <Par etiqueta="Barrio">{p.barrio}</Par>
                <Par etiqueta="Fecha">{formatoFecha(p.fecha)}</Par>
                <div className="col-span-2">
                  <Par etiqueta="Email">{p.email}</Par>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </Seccion>

      <Seccion
        titulo={`Propuestas de corrección (${propuestas.length})`}
        bajada="Pedidos de cambio sobre un registro existente. Mientras no se aprueban, el pedido confirmado queda igual."
      >
        {propuestas.length === 0 && <p>Sin datos.</p>}
        <ul className="grid gap-4 md:grid-cols-2">
          {propuestas.map((pr) => (
            <li key={pr.id} className="tarjeta p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-2xl">
                  Sobre {codigo(pr.pedidoId)} <span className="text-base text-muted-foreground">v{pr.versionDePartida}</span>
                </h3>
                <span className="rounded-full bg-secondary px-3 py-1 text-sm font-bold capitalize">{pr.decision}</span>
              </div>
              <dl className="mt-3 space-y-3 text-[0.95rem]">
                <Par etiqueta="Cambio pedido">
                  {pr.cambios.map((x) => `${x.campo}: «${x.de}» → «${x.a}»`).join(" · ")}
                </Par>
                <Par etiqueta="Motivo">{pr.motivo}</Par>
                <Par etiqueta="La creó">
                  {actor(pr.creadorId)} · {formatoFecha(pr.creadaEn)}
                </Par>
                <Par etiqueta="Decisión">
                  {pr.decididaEn
                    ? `${actor(pr.decisorId)} · ${formatoFecha(pr.decididaEn)} · ${pr.motivoDecision ?? ""}`
                    : "Todavía sin revisar"}
                </Par>
              </dl>
            </li>
          ))}
        </ul>
      </Seccion>

      <Seccion
        titulo={`Historial de operaciones (${estado.comandos.length})`}
        bajada="Cada operación con quién la hizo, cuándo y qué produjo. Las rechazadas no generan eventos."
      >
        <ol className="space-y-3">
          {[...estado.comandos].reverse().map((cmd) => {
            const eventos = estado.eventos.filter((e) => e.comandoId === cmd.id);
            return (
              <li key={cmd.id} className="tarjeta p-5 text-[0.95rem]">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-bold">
                    {cmd.tipo} · {actor(cmd.actorId)}
                  </p>
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-bold ${cmd.resultado === "aplicado" ? "bg-secondary" : "bg-coral-soft"}`}
                  >
                    {cmd.resultado === "aplicado" ? `Aplicado · rev. ${cmd.revisionResultante}` : "Rechazado"}
                  </span>
                </div>
                <p className="text-muted-foreground">
                  {formatoFecha(cmd.instante)} · esperaba la revisión {cmd.revisionEsperada} ·{" "}
                  <span className="break-all">id {cmd.id}</span>
                </p>
                {cmd.motivoRechazo && <p className="mt-1">{cmd.motivoRechazo}</p>}
                {eventos.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {eventos.map((e) => (
                      <li key={e.id}>
                        {e.tipo} en {codigo(e.entidadId)}: {e.estadoAnterior ?? "sin estado"} → {e.estadoNuevo}
                        {typeof e.efecto["estimado"] === "number" ? ` · ${formatoPesos(e.efecto["estimado"])}` : ""}
                        {e.motivo ? ` · ${e.motivo}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      </Seccion>
    </>
  );
}

function Copia({ estado, alCambiar }: { estado: Estado | null; alCambiar: () => void }) {
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [pedirReinicio, setPedirReinicio] = useState(false);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    setFallo(window.sessionStorage.getItem(CLAVE_FALLO) === "1");
  }, []);

  function exportar() {
    if (!estado) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(estado, null, 2)], { type: "application/json" }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `buena-vida-paisajismo-rev${estado.revision}.json`;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  async function elegir(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    setMensaje(null);
    if (!archivo) return;
    setLectura(leerCopia(await archivo.text()));
  }

  function aplicar(nuevo: Estado, exito: string) {
    const guardado = guardar(navegador, nuevo);
    setMensaje(guardado.ok ? exito : guardado.motivo);
    if (guardado.ok) {
      setLectura(null);
      setPedirReinicio(false);
      alCambiar();
    }
  }

  return (
    <Seccion
      titulo="Copia de seguridad"
      bajada="Solo se toca la información de esta página en este navegador. Una copia con errores se rechaza entera."
    >
      <div className="tarjeta space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <button type="button" className="btn btn-primary" onClick={exportar} disabled={!estado}>
            Descargar copia
          </button>
          <label className="btn btn-ghost cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-ring">
            Restaurar desde un archivo
            <input type="file" accept="application/json,.json" className="sr-only" onChange={elegir} />
          </label>
          <button type="button" className="btn btn-ghost" onClick={() => setPedirReinicio(true)}>
            Volver a los datos de ejemplo
          </button>
        </div>

        {lectura && !lectura.ok && (
          <div role="alert" className="rounded-xl border border-destructive bg-coral-soft p-4">
            <p className="font-bold">{lectura.motivo} No cambiamos nada.</p>
            <Problemas lista={lectura.detalle} />
          </div>
        )}
        {lectura?.ok && (
          <div role="alertdialog" aria-label="Confirmar restauración" className="rounded-xl bg-secondary p-4">
            <p className="font-bold">
              La copia es válida: {lectura.estado.entidades.pedidos.length} pedidos, revisión {lectura.estado.revision}
              {lectura.migrado ? " (formato anterior, se actualiza al restaurar)" : ""}.
            </p>
            <p className="text-sm">Si seguís, reemplaza todo lo que hay guardado ahora en esta página.</p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <button type="button" className="btn btn-coral" onClick={() => aplicar(lectura.estado, "Copia restaurada.")}>
                Sí, restaurar esta copia
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setLectura(null)}>
                Cancelar
              </button>
            </div>
          </div>
        )}
        {pedirReinicio && (
          <div role="alertdialog" aria-label="Confirmar reinicio" className="rounded-xl bg-secondary p-4">
            <p className="font-bold">¿Volver a los cuatro pedidos de ejemplo?</p>
            <p className="text-sm">Se reemplazan los pedidos cargados en este navegador. Descargá una copia antes si los querés conservar.</p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <button type="button" className="btn btn-coral" onClick={() => aplicar(crearSemilla(), "Datos de ejemplo cargados.")}>
                Sí, cargar los datos de ejemplo
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setPedirReinicio(false)}>
                Cancelar
              </button>
            </div>
          </div>
        )}
        {mensaje && (
          <p role="status" className="font-bold">
            {mensaje}
          </p>
        )}

        <label className="opcion">
          <input
            type="checkbox"
            checked={fallo}
            onChange={(e) => {
              setFallo(e.target.checked);
              if (e.target.checked) window.sessionStorage.setItem(CLAVE_FALLO, "1");
              else window.sessionStorage.removeItem(CLAVE_FALLO);
            }}
          />
          <span>
            <span className="font-bold">Simular que el guardado falla</span>
            <span className="block text-sm text-muted-foreground">
              Para ensayar qué pasa si el navegador no puede guardar: el pedido queda en revisión y se puede
              reintentar. Dura mientras esta pestaña esté abierta.
            </span>
          </span>
        </label>
      </div>
    </Seccion>
  );
}

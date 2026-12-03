import { createFileRoute, Link } from "@tanstack/react-router";

import { FormularioPedido } from "@/components/landing/FormularioPedido";
import { Flor, Ginkgo, Hojita, Monstera, Palma, Ramo } from "@/components/landing/Hojas";
import { ATENCION, CATALOGO } from "@/domain/catalogo";
import { formatoPesos } from "@/domain/reglas";

const TITULO = "Buena Vida · Tu jardín, de a una etapa";
const DESCRIPCION =
  "Paisajismo por etapas del vivero Buena Vida: empezá por lo que hoy te alcanza y contanos tu espacio para recibir una propuesta concreta.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITULO },
      { name: "description", content: DESCRIPCION },
      { property: "og:title", content: TITULO },
      { property: "og:description", content: DESCRIPCION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Inicio,
});

const PLANTAS = [
  {
    nombre: "Tropicales de interior",
    texto: "Hojas grandes y recortadas que cambian un living entero con una sola maceta.",
    Dibujo: Monstera,
  },
  {
    nombre: "Árboles asiáticos",
    texto: "Copas livianas y follaje que se enciende en otoño, para patios y canteros chicos.",
    Dibujo: Ginkgo,
  },
  {
    nombre: "Follajes exóticos",
    texto: "Texturas y verdes poco vistos para armar rincones que no se parecen a ningún otro.",
    Dibujo: Palma,
  },
];

function Inicio() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <a href="#contenido" className="btn btn-primary sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50">
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#inicio" className="flex items-center gap-2">
            <Hojita className="h-8 w-5" />
            <span className="font-display text-2xl leading-none">Buena Vida</span>
            <span className="hidden text-sm text-muted-foreground sm:inline">vivero · paisajismo</span>
          </a>
          <nav aria-label="Secciones" className="flex items-center gap-1 text-sm font-bold sm:gap-5">
            <a href="#etapas" className="hidden rounded-full px-2 py-2 hover:text-coral-deep sm:inline">
              Las etapas
            </a>
            <a href="#plantas" className="hidden rounded-full px-2 py-2 hover:text-coral-deep sm:inline">
              Las plantas
            </a>
            <a href="#pedido" className="btn btn-coral min-h-11 px-4 py-2">
              Contanos tu espacio
            </a>
          </nav>
        </div>
      </header>

      <main id="contenido">
        <section id="inicio" className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-14 pt-10 sm:px-6 md:grid-cols-[1.1fr_0.9fr] md:pb-20 md:pt-16">
          <div>
            <p className="sobrelinea">Paisajismo por etapas</p>
            <h1 className="mt-3 text-[2.6rem] sm:text-6xl">
              Tu jardín no tiene que llegar <em className="text-coral-deep">todo junto</em>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              En Buena Vida armamos espacios verdes de a una etapa: empezás por lo que hoy te alcanza y el resto se
              suma cuando quieras. Contanos cómo es tu lugar y te respondemos con una propuesta concreta.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <a href="#pedido" className="btn btn-primary">
                Contanos tu espacio
              </a>
              <a href="#etapas" className="btn btn-ghost">
                Ver cómo son las etapas
              </a>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">
              Desde {formatoPesos(100000)} · Sin compromiso · {ATENCION}
            </p>
          </div>
          <Ramo className="mx-auto w-full max-w-[18rem] md:max-w-md" />
        </section>

        <section id="etapas" className="bg-primary text-primary-foreground">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
            <p className="sobrelinea text-coral-soft">Un mismo camino</p>
            <h2 className="mt-3 max-w-2xl text-4xl sm:text-5xl">Tres etapas. Vos elegís por cuál empezar.</h2>
            <p className="mt-4 max-w-2xl text-primary-foreground/85">
              Desde la parquización hasta el diseño completo del espacio. Ninguna etapa te obliga a hacer la
              siguiente.
            </p>

            <ol className="relative mt-10 grid gap-6 md:grid-cols-3 md:gap-5">
              <svg
                aria-hidden
                viewBox="0 0 600 40"
                preserveAspectRatio="none"
                className="absolute left-[8%] top-3 hidden h-10 w-[84%] md:block"
              >
                <path
                  d="M0 20Q75-6 150 20T300 20T450 20T600 20"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  strokeDasharray="1 10"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {CATALOGO.modalidades.map((m, indice) => (
                <li key={m.id} className="relative pl-14 md:pl-0 md:pt-20">
                  {indice < CATALOGO.modalidades.length - 1 && (
                    <span
                      aria-hidden
                      className="absolute bottom-[-1.5rem] left-[1.3rem] top-12 border-l-2 border-dashed border-accent md:hidden"
                    />
                  )}
                  <span className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full bg-accent font-display text-2xl text-accent-foreground md:left-1/2 md:h-14 md:w-14 md:-translate-x-1/2">
                    {m.orden}
                  </span>
                  <article className="h-full rounded-3xl bg-background p-6 text-foreground">
                    <p className="sobrelinea">Etapa {m.orden}</p>
                    <h3 className="mt-1 text-3xl">{m.nombre}</h3>
                    <p className="mt-2 text-muted-foreground">{m.descripcion}</p>
                    <dl className="mt-5 space-y-2 border-t border-border pt-4 text-[0.95rem]">
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">Por m²</dt>
                        <dd className="font-bold">{formatoPesos(m.tarifaPorM2)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">Mínimo</dt>
                        <dd className="font-bold">{formatoPesos(m.minimo)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">Plazo</dt>
                        <dd className="text-right font-bold">{m.plazo}</dd>
                      </div>
                    </dl>
                  </article>
                </li>
              ))}
            </ol>
            <p className="mt-8 max-w-2xl text-sm text-primary-foreground/80">
              El mínimo de {formatoPesos(100000)} lo define el vivero. El resto de los precios y plazos son de ejemplo:
              el valor final sale de la propuesta que te armamos.
            </p>
          </div>
        </section>

        <section id="plantas" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <p className="sobrelinea">Lo que pocos tienen</p>
          <h2 className="mt-3 max-w-2xl text-4xl sm:text-5xl">Plantas que no vas a ver en cualquier vereda</h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Somos un vivero chico y elegimos cada especie. Estas son las que más nos piden para los proyectos.
          </p>
          <ul className="mt-9 grid gap-5 md:grid-cols-3">
            {PLANTAS.map(({ nombre, texto, Dibujo }) => (
              <li key={nombre} className="tarjeta flex items-center gap-5 p-6 md:flex-col md:items-start">
                <div className="flex h-24 w-24 flex-none items-center justify-center rounded-full bg-coral-soft md:h-32 md:w-32">
                  <Dibujo className="h-20 md:h-28" />
                </div>
                <div>
                  <h3 className="text-2xl">{nombre}</h3>
                  <p className="mt-1 text-muted-foreground">{texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="pedido" className="relative bg-secondary">
          <Flor className="absolute right-4 top-6 hidden h-20 w-20 lg:block" />
          <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 md:py-20">
            <p className="sobrelinea">Sin apuro</p>
            <h2 className="mt-3 text-4xl sm:text-5xl">Contanos tu espacio</h2>
            <p className="mb-8 mt-4 max-w-2xl text-muted-foreground">
              Con estos datos el vivero te responde con una propuesta concreta. El estimado que ves es orientativo y no
              te compromete a nada.
            </p>
            <FormularioPedido />
          </div>
        </section>
      </main>

      <footer className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-3xl">Buena Vida</p>
            <p className="mt-1 text-primary-foreground/85">Vivero y paisajismo por etapas · {ATENCION}</p>
          </div>
          <div className="text-sm text-primary-foreground/80 md:text-right">
            <p>Demo con datos de ejemplo. Los pedidos se guardan solo en este navegador.</p>
            <Link to="/registro" className="mt-1 inline-block py-2 font-bold underline">
              Ver el registro de la demo
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

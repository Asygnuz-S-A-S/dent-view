import Link from "next/link";
import type { Pregunta } from "@/lib/soluciones";

// Piezas compartidas por las páginas públicas. El margen lateral crece con la pantalla: nada toca los bordes.
export const contenedor = "mx-auto w-full max-w-7xl px-6 sm:px-10 lg:px-16";
export const seccion = `${contenedor} py-20 md:py-28`;
export const h2 = "text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-balance md:text-[2.75rem]";
export const entrada = "mt-4 max-w-2xl text-lg text-pretty text-muted-foreground";
export const coral = "inline-flex min-h-12 items-center justify-center rounded-full bg-marca-coral px-7 text-base font-semibold text-marca-coral-ink shadow-lg hover:bg-marca-coral/85 motion-safe:transition-transform motion-safe:active:scale-95";
export const portada = "relative overflow-hidden bg-marca-tinta pt-19 text-white [background-image:radial-gradient(50rem_30rem_at_85%_0,color-mix(in_oklch,var(--marca-coral)_26%,transparent),transparent_70%)]";

/** Datos estructurados para buscadores y asistentes; `<` se escapa para que nada cierre el script. */
export function DatosEstructurados({ datos }: { datos: object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": datos }).replace(/</g, "\\u003c") }} />;
}

export const datosPreguntas = (preguntas: readonly Pregunta[]) => ({
  "@type": "FAQPage", mainEntity: preguntas.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
});

export function SeccionPreguntas({ preguntas }: { preguntas: readonly Pregunta[] }) {
  return (
    <section id="preguntas" className={`${seccion} grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-16`}>
      <div>
        <h2 className={h2}>Preguntas frecuentes</h2>
        <p className={entrada}>¿Te queda otra duda? <Link href="/demo" className="font-medium text-foreground underline underline-offset-4">Escríbenos</Link> y la resolvemos contigo.</p>
      </div>
      <div className="divide-y rounded-3xl border bg-card px-2 shadow-xs sm:px-4">
        {preguntas.map(([q, a]) => (
          <details key={q} className="group px-4">
            <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-4 py-4 text-lg font-medium marker:content-none [&::-webkit-details-marker]:hidden">
              {q}
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-marca-coral-texto transition-transform duration-300 group-open:rotate-45">+</span>
            </summary>
            <p className="max-w-prose pb-6 text-pretty text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function CierreDemo({ titulo = "Mira tu centro funcionando sin papel" }: { titulo?: string }) {
  return (
    <section aria-labelledby="cierre" className={`${contenedor} pb-20 md:pb-28`}>
      <div className="rounded-[2.5rem] bg-marca-tinta px-6 py-14 text-center text-white shadow-xl [background-image:radial-gradient(36rem_20rem_at_50%_120%,color-mix(in_oklch,var(--marca-coral)_38%,transparent),transparent_70%)] md:px-16 md:py-20">
        <h2 id="cierre" className={`${h2} mx-auto max-w-2xl`}>{titulo}</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-pretty text-white/80">Te mostramos la plataforma con datos de ejemplo y vemos contigo qué necesita tu centro para empezar.</p>
        <Link href="/demo" className={`${coral} mt-8`}>Habla con nosotros</Link>
      </div>
    </section>
  );
}

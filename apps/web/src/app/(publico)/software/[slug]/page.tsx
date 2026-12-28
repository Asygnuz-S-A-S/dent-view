import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { NavAnclasMovil } from "@/components/publico/barra-publica";
import { CierreDemo, contenedor, coral, DatosEstructurados, datosPreguntas, h2, portada, seccion, SeccionPreguntas } from "@/components/publico/bloques";
import { MarcoDispositivo } from "@/components/publico/marco-dispositivo";
import { urlSitio } from "@/lib/rutas-publicas";
import { rutaSolucion, SOLUCIONES } from "@/lib/soluciones";

type Props = { params: Promise<{ slug: string }> };
const buscar = async (params: Props["params"]) => { const { slug } = await params; return SOLUCIONES.find((s) => s.slug === slug); };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await buscar(params);
  if (!s) return {};
  return { title: s.titulo, description: s.descripcion, alternates: { canonical: rutaSolucion(s) } };
}

export default async function PaginaSolucion({ params }: Props) {
  const s = await buscar(params);
  if (!s) notFound();
  const sitio = urlSitio();
  return (
    <>
      <DatosEstructurados datos={[
        { "@type": "WebPage", "@id": sitio + rutaSolucion(s), url: sitio + rutaSolucion(s), name: s.titulo, description: s.descripcion, inLanguage: "es-CO", about: { "@id": `${sitio}/#software` } },
        { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Mesial Hub", item: sitio }, { "@type": "ListItem", position: 2, name: s.nombre, item: sitio + rutaSolucion(s) }] },
        datosPreguntas(s.preguntas),
      ]} />
      <section className={portada}>
        <NavAnclasMovil />
        <div className={`${contenedor} grid items-center gap-12 py-14 md:py-24 lg:grid-cols-2 lg:gap-16`}>
          <div>
            <nav aria-label="Ruta" className="mb-4 flex items-center gap-2 text-sm text-white/75"><Link href="/" className="inline-flex min-h-11 items-center hover:underline">Mesial Hub</Link><span aria-hidden>/</span><span aria-current="page">{s.nombre}</span></nav>
            <h1 className="text-4xl font-bold leading-[1.05] tracking-[-0.035em] text-balance md:text-6xl">{s.h1}</h1>
            <p className="mt-6 max-w-xl text-lg text-pretty text-white/85">{s.resumen}</p>
            <Link href="/demo" className={`${coral} mt-8`}>Solicita una demo</Link>
          </div>
          <div className="px-[3%]"><MarcoDispositivo id={s.captura.id} forma="escritorio" ancho={960} alto={600} sizes="(min-width: 1280px) 540px, (min-width: 1024px) 44vw, 88vw" alPliegue alt={s.captura.alt} /></div>
        </div>
      </section>

      <section className={seccion}>
        <h2 className={h2}>Lo que resuelve en tu día a día</h2>
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {s.funciones.map(([t, d]) => (
            <li key={t} className="revelar rounded-3xl border bg-card p-7 shadow-xs">
              <Check aria-hidden className="size-6 text-marca-coral-texto" />
              <h3 className="mt-4 text-xl font-semibold tracking-tight">{t}</h3>
              <p className="mt-2 text-pretty text-muted-foreground">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y bg-card">
        <div className={seccion}>
          <h2 className={h2}>Cómo funciona</h2>
          <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {s.pasos.map(([t, d], i) => (
              <li key={t} className="revelar">
                <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-marca-tinta font-semibold text-white">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold">{t}</h3>
                <p className="mt-1 text-pretty text-muted-foreground">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <SeccionPreguntas preguntas={s.preguntas} />

      <section className={`${contenedor} pb-20`}>
        <h2 className="text-2xl font-semibold tracking-tight">También para</h2>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SOLUCIONES.filter((o) => o.slug !== s.slug).map((o) => (
            <li key={o.slug}><Link href={rutaSolucion(o)} className="group flex min-h-14 items-center justify-between gap-3 rounded-2xl border bg-card px-5 font-medium hover:border-marca-coral">{o.nombre}<ArrowRight aria-hidden className="size-4 transition-transform motion-safe:group-hover:translate-x-1" /></Link></li>
          ))}
        </ul>
      </section>
      <CierreDemo />
    </>
  );
}

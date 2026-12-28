import type { Metadata } from "next";
import Link from "next/link";
import { preload } from "react-dom";
import { ArrowRight, Building2, ClipboardCheck, CopyCheck, FlaskConical, MonitorSmartphone, PhoneOff, ReceiptText, ScanEye, ScanLine, Send, ShieldCheck, Stethoscope } from "lucide-react";
import { NavAnclasMovil } from "@/components/publico/barra-publica";
import { CierreDemo, contenedor, coral, DatosEstructurados, datosPreguntas, entrada, h2, portada, seccion, SeccionPreguntas } from "@/components/publico/bloques";
import { MarcoDispositivo } from "@/components/publico/marco-dispositivo";
import { RedCentros } from "@/components/publico/red-centros";
import { urlSitio } from "@/lib/rutas-publicas";
import { DEFINICION, PREGUNTAS, rutaSolucion, SOLUCIONES } from "@/lib/soluciones";

export const metadata: Metadata = {
  title: { absolute: "Software odontológico y de radiología oral | Mesial Hub" },
  description: "Agenda, historia clínica, visor DICOM, informes, RIPS y facturación electrónica para centros de radiología oral, clínicas odontológicas y laboratorios dentales en Colombia.",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
};


const perfiles = [
  { Icono: ScanLine, tono: "tono-aqua", slug: "radiologia-oral", t: "Centro de radiología oral", promesa: "Recibe la orden, toma el estudio y entrega el informe sin imprimir nada.", d: "Tus doctores remitentes piden en línea, el radiólogo informa sobre la imagen y el resultado sale por enlace." },
  { Icono: Building2, tono: "tono-lila", slug: "clinica-odontologica", t: "Clínica odontológica", promesa: "Pacientes, agenda, historia y cobros en una sola ficha.", d: "Para equipos con varios odontólogos, recepción y permisos por rol." },
  { Icono: Stethoscope, tono: "tono-cielo", slug: "odontologo-particular", t: "Odontólogo particular", promesa: "Tu consultorio completo, desde el celular.", d: "Agenda, historia firmada, radiografías y cobros en una cuenta." },
  { Icono: FlaskConical, tono: "tono-lima", slug: "laboratorio-dental", t: "Laboratorio dental", promesa: "Cada trabajo a la vista, de la orden al pago.", d: "Trabajos por odontólogo cliente, etapas de producción y cartera." },
  { Icono: ScanEye, tono: "tono-ambar", slug: "visor-dicom-dental", t: "Visor DICOM", promesa: "Abre una tomografía sin instalar un visor.", d: "CBCT, panorámica e intraoral en el navegador y en el celular." },
] as const;

const ventajas = [
  { Icono: PhoneOff, tono: "tono-aqua", t: "Menos llamadas a recepción", d: "El doctor sigue su orden en línea y el paciente abre el resultado desde un enlace." },
  { Icono: CopyCheck, tono: "tono-lila", t: "Los datos se escriben una vez", d: "Lo que llega en la orden te sirve para la cita, el informe, la factura y los RIPS." },
  { Icono: MonitorSmartphone, tono: "tono-cielo", t: "Listo en cualquier pantalla", d: "Abre la agenda o una tomografía en el navegador, sin instalar programas." },
  { Icono: ShieldCheck, tono: "tono-lima", t: "Cada quien ve lo suyo", d: "Recepción agenda y cobra. Lo clínico queda para el equipo médico." },
] as const;

const cambios = [
  { Icono: ClipboardCheck, antes: "¿Me reenvías la orden? No la encuentro.", t: "La orden llega completa", d: "Queda en la ficha del paciente, con los estudios y el motivo que escribió el doctor." },
  { Icono: ScanEye, antes: "El CD no abre en mi computador.", t: "El estudio se abre con un clic", d: "El doctor lo revisa en el navegador, también desde el celular." },
  { Icono: Send, antes: "¿Ya está el resultado?", t: "El resultado sale por enlace", d: "Doctor y paciente lo abren con su código, sin pasar por recepción." },
  { Icono: ReceiptText, antes: "Nos faltan datos para los RIPS de este mes.", t: "La cuenta se arma mientras atiendes", d: "Factura y RIPS salen de la atención, y ves qué dato falta antes de enviarlos." },
] as const;

const modulos = [
  { id: "orden", e: "Orden", t: "El pedido llega completo, sin llamadas", d: "El doctor escoge los estudios y el centro los recibe al instante, con los datos del paciente y el motivo. Nadie vuelve a copiar una orden a mano.", alt: "Pantalla de una orden de estudio de un centro de demostración", movil: false },
  { id: "agenda", e: "Agenda", t: "Recepción sabe quién sigue", d: "Citas por sala y profesional en una sola vista. Marca la llegada con un toque y todo el equipo se entera.", alt: "Agenda del día con citas en varias salas de un centro de demostración", movil: false },
  { id: "visor", e: "Visor DICOM", t: "Abre la tomografía en el navegador", d: "Tomografías CBCT, panorámicas y radiografías intraorales en su formato original, sin instalar programas ni esperar un CD.", alt: "Visor con una radiografía panorámica sintética de la demo", movil: false },
  { id: "informe", e: "Informe", t: "Del estudio al resultado, en la misma pantalla", d: "El radiólogo escribe con la imagen abierta y agrega capturas. El doctor y el paciente reciben el informe por un enlace con código.", alt: "Informe radiológico de un estudio de demostración", movil: false },
  { id: "evolucion", e: "Historia clínica", t: "Lo que firmas, queda firmado", d: "Cada evolución lleva firma y fecha. Después no se edita: las correcciones se agregan como entradas nuevas y el historial queda completo.", alt: "Evolución clínica firmada de un paciente de demostración", movil: false },
  { id: "plan", e: "Plan de tratamiento", t: "Un plan que el paciente entiende", d: "Organiza el tratamiento por fases, con su valor. El paciente lo aprueba y tú ves qué va hecho y qué falta.", alt: "Cotización aceptada, con sus fases, de un paciente de demostración", movil: false },
  { id: "factura-rips", e: "Factura y RIPS", t: "Cierra el mes sin volver a digitar", d: "La factura electrónica y los RIPS salen de la atención que ya registraste. Una lista te muestra qué dato falta antes de enviarlos.", alt: "Orden de demostración con su RIPS: lista de verificación e historial de envíos", movil: false },
] as const;

const modulosFilas = [...modulos, { id: "visor-movil", e: "En el celular", t: "El doctor revisa el estudio donde esté", d: "El mismo visor se adapta a la pantalla del teléfono. Solo hace falta el navegador.", alt: "El visor de estudios en un celular, con una radiografía panorámica sintética", movil: true }] as const;
const SIZES_MODULO = "(min-width: 1152px) 640px, (min-width: 768px) 56vw, calc(100vw - 4rem)";
const SIZES_PORTADA = "(min-width: 1152px) 525px, (min-width: 1024px) 45vw, calc(100vw - 4rem)";
const flota = "vidrio-oscuro absolute z-20 rounded-2xl px-4 py-3 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.6)] ring-1 ring-white/25 motion-safe:animate-[flotar_7s_ease-in-out_infinite]";

const seguridad = [
  ["Cada centro, por separado", "La información de tu centro no se mezcla con la de otros. Solo entra quien tú invitas, con el permiso que le das."],
  ["Verificación en dos pasos", "Quien administra el centro confirma su ingreso con un segundo código, además de la contraseña."],
  ["Registro de accesos", "Cada acceso y cambio importante queda registrado."],
  ["Historia inmodificable", "Lo firmado no se edita; las correcciones se agregan."],
  ["Ley 1581 de 2012", "Tratamiento de datos personales con aviso, finalidades y canal para tus derechos."],
] as const;

export default function Landing() {
  // Solo la captura de portada del portátil, y solo desde 640 px (debajo se oculta y el h1 es el LCP); el srcset elige el archivo. La del celular no se prioriza.
  preload("/marca/capturas/portada-960.avif", { as: "image", imageSrcSet: "/marca/capturas/portada-640.avif 640w, /marca/capturas/portada-960.avif 960w", imageSizes: SIZES_PORTADA, type: "image/avif", media: "(min-width: 640px)" });
  const sitio = urlSitio();
  return (
    <>
      <DatosEstructurados datos={[
        { "@type": "Organization", "@id": `${sitio}/#organizacion`, name: "Mesial Hub", url: sitio, logo: `${sitio}/icon-512.png`, areaServed: "CO" },
        { "@type": "WebSite", "@id": `${sitio}/#sitio`, url: sitio, name: "Mesial Hub", inLanguage: "es-CO", publisher: { "@id": `${sitio}/#organizacion` } },
        { "@type": "SoftwareApplication", "@id": `${sitio}/#software`, name: "Mesial Hub", url: sitio, description: DEFINICION, applicationCategory: "BusinessApplication", applicationSubCategory: "Software odontológico y de radiología oral", operatingSystem: "Navegador web", inLanguage: "es-CO", image: `${sitio}/marca/og.png`, publisher: { "@id": `${sitio}/#organizacion` }, featureList: SOLUCIONES.map((x) => x.nombre).concat("Agenda", "Historia clínica odontológica", "RIPS", "Facturación electrónica") },
        datosPreguntas(PREGUNTAS),
      ]} />
      <section className={portada}>
        <NavAnclasMovil />
        <div className={`${contenedor} grid items-center gap-12 py-12 md:py-24 lg:grid-cols-[1fr_1.1fr] lg:gap-16`}>
          <div>
            <h1 className="text-[2.6rem] font-bold leading-[1.04] tracking-[-0.035em] text-balance md:text-5xl 2xl:text-6xl">
              El software que lleva tu centro odontológico del pedido al resultado, sin papel
              <span aria-hidden className="ml-2 inline-block size-3 rounded-full bg-marca-coral align-baseline" />
            </h1>
            <p className="mt-6 max-w-lg text-lg text-pretty text-white/85">Órdenes, agenda, visor DICOM, informes, historia clínica, facturación y RIPS en un solo lugar. Para radiología oral, clínicas, consultorios y laboratorios dentales.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/demo" className={coral}>Solicita una demo</Link>
              <a href="#modulos" className="inline-flex min-h-11 items-center rounded-full px-5 text-base font-medium text-white ring-1 ring-white/30 hover:bg-white/10">Ver cómo funciona</a>
            </div>
          </div>
          <div className="relative pb-10 sm:pr-16">
            <div className="hidden sm:block [&>figure>div:first-child]:shadow-[0_40px_90px_-20px_rgba(0,0,0,0.85)]">
              <MarcoDispositivo id="portada" forma="escritorio" ancho={960} alto={600} sizes={SIZES_PORTADA} alPliegue alt="Mesial Hub en un computador: agenda de un centro de demostración" />
            </div>
            <div className="mx-auto w-36 sm:absolute sm:-bottom-2 sm:right-0 sm:w-40">
              <MarcoDispositivo id="portada-movil" forma="movil" ancho={480} alto={1040} sizes="(min-width: 640px) 160px, 144px" alPliegue alt="Mesial Hub en un celular" />
            </div>
            <div aria-hidden className={`${flota} left-0 top-[52%] sm:-left-3 sm:top-[58%]`}>
              <p className="flex items-center gap-2 text-sm font-semibold"><span className="size-2.5 rounded-full bg-marca-coral" />Informe entregado</p>
              <p className="mt-0.5 text-xs text-white/80">Al doctor y al paciente</p>
            </div>
            <div aria-hidden className={`${flota} right-0 top-3 [animation-delay:-3s] sm:right-6`}>
              <p className="flex items-center gap-2 text-sm font-semibold"><span className="size-2.5 rounded-full bg-marca-coral" />Estudio listo en el visor</p>
              <p className="mt-0.5 text-xs text-white/80">CBCT · sin instalar nada</p>
            </div>
          </div>
        </div>
      </section>

      <section id="que-es" className="border-b bg-card">
        <div className={seccion}>
          <div className="grid items-end gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
            <div>
              <p className="font-semibold text-marca-coral-texto">¿Qué es Mesial Hub?</p>
              <h2 className={`${h2} mt-3`}>Atiende, informa y cobra sin cambiar de programa</h2>
            </div>
            <p className="text-lg text-pretty text-muted-foreground">{DEFINICION}</p>
          </div>
          <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ventajas.map(({ Icono, tono, t, d }) => (
              <li key={t} className={`revelar tono ${tono} rounded-[2rem] p-7 shadow-sm`}>
                <span className="flex size-12 items-center justify-center rounded-2xl bg-white/70 shadow-xs dark:bg-white/10"><Icono aria-hidden className="size-6" /></span>
                <h3 className="mt-6 text-xl leading-tight font-semibold tracking-tight text-balance">{t}</h3>
                <p className="mt-2 text-pretty">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="problema" className={seccion}>
        <h2 className={`${h2} max-w-3xl`}>Tu equipo está para atender pacientes, no para perseguir órdenes por WhatsApp</h2>
        <p className={entrada}>Cada mensaje sin responder y cada archivo perdido le quita tiempo a tu consulta. Mira cómo cambia el día cuando todo queda en un solo lugar.</p>
        <div aria-hidden className="mt-14 hidden grid-cols-[1fr_4rem_1.15fr] text-sm font-semibold md:grid">
          <p className="pl-2 text-muted-foreground">Lo que hoy se oye en recepción</p><span /><p className="pl-2 text-marca-coral-texto">Con Mesial Hub</p>
        </div>
        <ul className="mt-10 grid gap-10 md:mt-5 md:gap-4">
          {cambios.map(({ Icono, antes, t, d }) => (
            <li key={t} className="revelar grid items-center gap-3 md:grid-cols-[1fr_4rem_1.15fr] md:gap-0">
              <p className="mr-10 rounded-3xl rounded-bl-md border bg-card px-6 py-5 text-lg text-pretty text-muted-foreground shadow-xs md:mr-0"><span className="sr-only">Antes: </span>«{antes}»</p>
              <ArrowRight aria-hidden className="mx-auto hidden size-6 text-marca-coral-texto md:block" />
              <div className="ml-10 flex items-start gap-4 rounded-3xl rounded-br-md bg-marca-tinta p-6 text-white shadow-lg md:ml-0">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-marca-coral text-marca-coral-ink"><Icono aria-hidden className="size-5.5" /></span>
                <div><h3 className="text-lg leading-snug font-semibold"><span className="sr-only">Con Mesial Hub: </span>{t}</h3><p className="mt-1 text-pretty text-white/80">{d}</p></div>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link href="/demo" className={coral}>Quiero verlo en mi centro</Link>
          <p className="text-muted-foreground">Te lo mostramos con datos de ejemplo.</p>
        </div>
      </section>

      <section id="para-quien" className="border-y bg-card">
        <div className={seccion}>
          <h2 className={h2}>Hecho para la forma en que trabajas</h2>
          <p className={entrada}>Cada tipo de centro ve solo lo que usa. Elige el tuyo para conocer los detalles.</p>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
            {perfiles.map(({ Icono, tono, slug, t, promesa, d }, i) => (
              <Link key={slug} href={rutaSolucion({ slug })} className={`revelar tono ${tono} group flex flex-col rounded-[2rem] p-7 shadow-sm outline-none transition-shadow duration-300 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring md:p-8 ${i === 0 ? "sm:col-span-2 lg:col-span-3" : i === 1 ? "lg:col-span-3" : "lg:col-span-2"} ${i === 4 ? "sm:max-lg:col-span-1" : ""}`}>
                <span className="flex size-12 items-center justify-center rounded-2xl bg-marca-tinta text-white"><Icono aria-hidden className="size-5.5" /></span>
                <p className="mt-6 text-sm font-semibold">{t}</p>
                <h3 className={`mt-1 font-semibold leading-tight tracking-[-0.02em] text-balance ${i < 2 ? "text-2xl md:text-3xl" : "text-xl md:text-2xl"}`}>{promesa}</h3>
                <p className="mt-3 mb-6 text-pretty">{d}</p>
                <span className="mt-auto inline-flex items-center gap-2 font-semibold">Ver más<ArrowRight aria-hidden className="size-4 transition-transform duration-300 motion-safe:group-hover:translate-x-1.5" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="modulos" className={seccion}>
        <h2 className={h2}>Así trabaja tu centro, paso a paso</h2>
        <p className={entrada}>Una sola información acompaña al paciente desde el pedido hasta la factura. Las capturas son de la demo, con pacientes de ejemplo.</p>
        <div className="mt-14 grid gap-20 md:gap-28">
          {modulosFilas.map((m, i) => (
            <article key={m.id} className="revelar grid items-center gap-8 md:grid-cols-12 md:gap-14">
              <div className={`md:col-span-7 ${m.movil ? "" : "px-[3%]"} ${i % 2 ? "md:order-2" : ""}`}>
                <MarcoDispositivo id={m.id} forma={m.movil ? "movil" : "escritorio"} ancho={m.movil ? 480 : 960} alto={m.movil ? 1040 : 600} sizes={m.movil ? "240px" : SIZES_MODULO} alt={m.alt} />
              </div>
              <div className="md:col-span-5">
                <p className="text-sm font-semibold text-marca-coral-texto"><span aria-hidden className="mr-2 tabular-nums">{String(i + 1).padStart(2, "0")}</span>{m.e}</p>
                <h3 className="mt-2 text-2xl font-semibold leading-tight tracking-[-0.025em] text-balance md:text-3xl">{m.t}</h3>
                <p className="mt-4 text-lg text-pretty text-muted-foreground">{m.d}</p>
                {m.id === "visor" && <Link href="/software/visor-dicom-dental" className="mt-3 inline-flex min-h-12 items-center gap-2 font-medium underline-offset-4 hover:underline">Conoce el visor DICOM <ArrowRight aria-hidden className="size-4" /></Link>}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="red" className="border-y bg-card">
        <div className={`${seccion} grid items-center gap-12 md:grid-cols-2 md:gap-20`}>
          <div>
            <h2 className={h2}>Clínicas y radiólogos, conectados</h2>
            <p className={entrada}>Un centro radiológico recibe pedidos de clínicas y consultorios, y les devuelve el informe y las imágenes en el mismo lugar. Cada centro conserva sus propios datos.</p>
          </div>
          <RedCentros />
        </div>
      </section>

      <section id="cumplimiento" className={seccion}>
        <h2 className={h2}>RIPS, factura electrónica y licencias al día</h2>
        <p className={entrada}>Preparamos lo que pide la norma en Colombia y te decimos con claridad qué depende de ti.</p>
        <ul className="mt-12 grid gap-10 md:grid-cols-3">
          <li className="border-l-2 border-marca-coral pl-5"><h3 className="text-lg font-semibold">RIPS y factura electrónica</h3><p className="mt-2 text-muted-foreground">Mesial Hub incluye y genera RIPS y factura electrónica (Res. 948 de 2026).</p></li>
          <li className="border-l-2 border-marca-coral pl-5"><h3 className="text-lg font-semibold">Resumen Digital de Atención</h3><p className="mt-2 text-muted-foreground">RDA en FHIR (Res. 1888 de 2025), listo para activar con tus credenciales.</p></li>
          <li className="border-l-2 border-marca-coral pl-5"><h3 className="text-lg font-semibold">Licencias y REPS</h3><p className="mt-2 text-muted-foreground">El tablero de licencias de rayos X y REPS te avisa antes de que venzan.</p></li>
        </ul>
      </section>

      <section id="seguridad" className="relative overflow-hidden bg-marca-tinta text-white [background-image:radial-gradient(44rem_26rem_at_8%_100%,color-mix(in_oklch,var(--marca-coral)_30%,transparent),transparent_70%),radial-gradient(36rem_22rem_at_100%_0,color-mix(in_oklch,var(--marca-coral)_14%,transparent),transparent_70%)]">
        <div className={seccion}>
          <h2 className={h2}>Los datos de tus pacientes, protegidos</h2>
          <p className="mt-4 max-w-2xl text-lg text-pretty text-white/80">Son datos de salud. Por eso cada acceso tiene dueño, permiso y registro.</p>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
            {seguridad.map(([t, d], i) => (
              <div key={t} className={`${i < 2 ? "lg:col-span-3" : "lg:col-span-2"} vidrio-oscuro rounded-3xl p-7 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)] ring-1 ring-white/15`}>
                <h3 className="font-semibold"><span aria-hidden className="mr-2 inline-block size-2 rounded-full bg-marca-coral align-middle" />{t}</h3>
                <p className="mt-2 text-white/80">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <SeccionPreguntas preguntas={PREGUNTAS} />
      <CierreDemo />
    </>
  );
}

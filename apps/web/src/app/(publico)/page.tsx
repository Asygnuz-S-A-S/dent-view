import type { Metadata } from "next";
import Link from "next/link";
import { preload } from "react-dom";
import { Building2, Check, ChartNoAxesCombined, FlaskConical, ScanLine, Stethoscope, X } from "lucide-react";
import { NavAnclasMovil } from "@/components/publico/barra-publica";
import { MarcoDispositivo } from "@/components/publico/marco-dispositivo";
import { RedCentros } from "@/components/publico/red-centros";

export const metadata: Metadata = {
  title: { absolute: "Mesial Hub · Del pedido al resultado, sin papel" },
  description: "Órdenes, citas, estudios con visor DICOM en el navegador, informes, historia clínica y facturación para centros radiológicos, clínicas y laboratorios dentales.",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
};

const coral = "inline-flex min-h-11 items-center justify-center rounded-full bg-marca-coral px-6 text-base font-semibold text-marca-coral-ink shadow-lg hover:bg-marca-coral/85 motion-safe:transition-transform motion-safe:active:scale-95";
const h2 = "text-3xl font-semibold leading-[1.08] tracking-[-0.03em] md:text-4xl";
const seccion = "mx-auto max-w-6xl px-4 py-16 md:py-24";

const perfiles = [
  { Icono: ScanLine, t: "Centro radiológico", promesa: "Recibe la orden, toma el estudio y entrega el informe sin imprimir nada.", d: "Órdenes de tus doctores remitentes, visor de imágenes, informe firmado y entrega digital." },
  { Icono: Building2, t: "Clínica y consultorio", promesa: "Pacientes, agenda, historia y facturación en un solo lugar.", d: "Con varios odontólogos, laboratorio y estudios en la misma ficha." },
  { Icono: Stethoscope, t: "Odontólogo particular", promesa: "Tu consultorio completo, en una sola cuenta.", d: "Agenda, estudios, evoluciones firmadas y facturación simple." },
  { Icono: FlaskConical, t: "Laboratorio dental", promesa: "Cada trabajo, de la orden a la cartera.", d: "Trabajos por odontólogo cliente, etapas de producción, facturación y cartera." },
  { Icono: ChartNoAxesCombined, t: "Gerencia", promesa: "Mira toda tu operación sin pedir reportes.", d: "Producción, cartera y alertas de uno o varios centros." },
] as const;

const modulos = [
  { id: "orden", t: "Orden", d: "Crea el pedido en segundos y llega al centro sin llamadas ni papel.", alt: "Pantalla de una orden de estudio de un centro de demostración", movil: false },
  { id: "agenda", t: "Cita", d: "Agenda por salas y profesionales, con recordatorios para tus pacientes.", alt: "Agenda del día con citas en varias salas de un centro de demostración", movil: false },
  { id: "visor", t: "Estudio y visor", d: "Abre tomografías CBCT y radiografías DICOM en el navegador y en el celular, sin instalar nada.", alt: "Visor con una radiografía panorámica sintética de la demo", movil: false },
  { id: "informe", t: "Informe", d: "El radiólogo informa sobre la imagen y el resultado llega al doctor y al paciente.", alt: "Informe radiológico de un estudio de demostración", movil: false },
  { id: "evolucion", t: "Evolución firmada", d: "Notas clínicas con firma. Una vez firmadas no se editan: las correcciones quedan como nuevas entradas.", alt: "Evolución clínica firmada de un paciente de demostración", movil: false },
  { id: "plan", t: "Plan de tratamiento", d: "Propón el plan, preséntalo al paciente y sigue su avance.", alt: "Cotización aceptada, con sus fases, de un paciente de demostración", movil: false },
  { id: "factura-rips", t: "Factura y RIPS", d: "Genera la factura electrónica y los RIPS desde la misma atención.", alt: "Orden de demostración con su RIPS: lista de verificación e historial de envíos", movil: false },
] as const;

const modulosFilas = [...modulos, { id: "visor-movil", t: "Visor en el celular", d: "El doctor revisa el estudio donde esté, sin descargar nada.", alt: "El visor de estudios en un celular, con una radiografía panorámica sintética", movil: true }] as const;
const SIZES_MODULO = "(min-width: 1152px) 640px, (min-width: 768px) 56vw, calc(100vw - 4rem)";
const SIZES_PORTADA = "(min-width: 1152px) 525px, (min-width: 1024px) 45vw, calc(100vw - 4rem)";
const flota = "vidrio-oscuro absolute z-20 rounded-2xl px-4 py-3 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.6)] ring-1 ring-white/25 motion-safe:animate-[flotar_7s_ease-in-out_infinite]";

const seguridad = [
  ["Cada centro, aislado", "Los datos de cada centro viven separados por organización: nadie ve lo de otro."],
  ["Verificación en dos pasos", "MFA para los roles con más permisos."],
  ["Auditoría", "Cada acceso y cambio importante queda registrado."],
  ["Historia inmodificable", "Lo firmado no se edita; las correcciones se agregan."],
  ["Ley 1581 de 2012", "Tratamiento de datos personales con aviso, finalidades y canal para tus derechos."],
] as const;

const preguntas = [
  ["¿Cuánto cuesta?", "Cada centro es distinto. Habla con nosotros y armamos una propuesta a tu medida."],
  ["¿Tengo que instalar un visor?", "No. El visor de imágenes funciona en el navegador, también en el celular."],
  ["¿Mis datos se mezclan con los de otros centros?", "No. Cada centro tiene sus datos aislados y su propio control de acceso."],
  ["¿Cómo empiezo?", "Solicita una demo: te mostramos la plataforma con datos de ejemplo y definimos los siguientes pasos."],
  ["¿Funciona en el celular?", "Sí. Las pantallas se adaptan al celular y las acciones principales quedan a un toque."],
] as const;

export default function Landing() {
  // Solo la captura de portada del portátil, y solo desde 640 px (debajo se oculta y el h1 es el LCP); el srcset elige el archivo. La del celular no se prioriza.
  preload("/marca/capturas/portada-960.avif", { as: "image", imageSrcSet: "/marca/capturas/portada-640.avif 640w, /marca/capturas/portada-960.avif 960w", imageSizes: SIZES_PORTADA, type: "image/avif", media: "(min-width: 640px)" });
  return (
    <>
      <section className="relative overflow-hidden bg-marca-tinta pt-14 text-white [background-image:radial-gradient(50rem_30rem_at_85%_0,color-mix(in_oklch,var(--marca-coral)_26%,transparent),transparent_70%)]">
        <NavAnclasMovil />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 md:py-20 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h1 className="text-5xl font-bold leading-[1.02] tracking-[-0.035em] md:text-6xl">
              Del pedido al resultado, sin papel.
              <span aria-hidden className="ml-2 inline-block size-3 rounded-full bg-marca-coral align-middle" />
            </h1>
            <p className="mt-5 max-w-lg text-lg text-white/80">Mesial Hub reúne órdenes, citas, estudios con visor, informes, historia clínica y facturación para tu centro odontológico o radiológico.</p>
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

      <section id="problema" className={seccion}>
        <h2 className={h2}>De la libreta y el WhatsApp a un solo flujo</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl bg-muted/60 p-8 text-muted-foreground">
            <h3 className="text-lg font-semibold">Hoy</h3>
            <ul className="mt-4 grid gap-3">
              {["Órdenes en papel o en chats que se pierden.", "Imágenes en CD, USB o enlaces que vencen.", "Informes que se reenvían a mano.", "Facturas y RIPS armados al final del mes."].map((t) => (
                <li key={t} className="flex gap-3"><X aria-hidden className="mt-0.5 size-5 shrink-0 opacity-60" /><span className="line-through decoration-muted-foreground/50">{t}</span></li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl bg-marca-tinta p-8 text-white shadow-xl">
            <h3 className="text-lg font-semibold">Con Mesial Hub<span aria-hidden className="ml-2 inline-block size-2.5 rounded-full bg-marca-coral align-middle" /></h3>
            <ul className="mt-4 grid gap-3">
              {["Un pedido digital que sigue a la atención.", "Estudios en el visor, desde cualquier dispositivo.", "Informe entregado al doctor y al paciente.", "Factura y RIPS desde la misma atención."].map((t) => (
                <li key={t} className="flex gap-3"><Check aria-hidden className="mt-0.5 size-5 shrink-0 text-marca-coral" /><span className="text-lg font-medium leading-snug">{t}</span></li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="para-quien" className="fondo-marca bg-muted/40">
        <div className={seccion}>
          <h2 className={h2}>Para quién es</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {perfiles.map(({ Icono, t, promesa, d }, i) => (
              <div key={t} className={`vidrio rounded-3xl p-6 shadow-sm md:p-8 ${i === 0 ? "sm:col-span-2" : ""}`}>
                <span className="flex size-11 items-center justify-center rounded-2xl bg-marca-tinta text-white"><Icono aria-hidden className="size-5" /></span>
                <p className="mt-5 text-sm font-medium text-marca-coral-texto">{t}</p>
                <h3 className={`mt-1 font-semibold leading-tight tracking-[-0.02em] ${i === 0 ? "text-2xl md:text-3xl" : "text-xl"}`}>{promesa}</h3>
                <p className="mt-3 text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="modulos" className={seccion}>
        <h2 className={h2}>Todo el recorrido, en pantalla</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">Capturas reales de la demo, con centros y pacientes de ejemplo.</p>
        <div className="mt-12 grid gap-16 md:gap-20">
          {modulosFilas.map((m, i) => (
            <article key={m.id} className="grid items-center gap-6 md:grid-cols-12 md:gap-10">
              <div className={`rounded-3xl bg-muted/50 p-4 shadow-inner md:col-span-7 md:p-6 ${i % 2 ? "md:order-2" : ""}`}>
                <MarcoDispositivo id={m.id} forma={m.movil ? "movil" : "escritorio"} ancho={m.movil ? 480 : 960} alto={m.movil ? 1040 : 600} sizes={m.movil ? "240px" : SIZES_MODULO} alt={m.alt} />
              </div>
              <div className="md:col-span-5">
                <p aria-hidden className="text-sm font-semibold tabular-nums text-marca-coral-texto">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-1 text-2xl font-semibold leading-tight tracking-[-0.025em] md:text-3xl">{m.t}</h3>
                <p className="mt-3 text-lg text-muted-foreground">{m.d}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="red" className="bg-muted/40">
        <div className={`${seccion} grid items-center gap-10 md:grid-cols-2`}>
          <div>
            <h2 className={h2}>Una red entre centros</h2>
            <p className="mt-3 text-muted-foreground">Un centro radiológico recibe pedidos de clínicas y consultorios, y les devuelve el informe y las imágenes en el mismo lugar. Cada centro conserva sus propios datos.</p>
          </div>
          <RedCentros />
        </div>
      </section>

      <section id="cumplimiento" className={seccion}>
        <h2 className={h2}>Cumplimiento, con lo que depende de ti claro</h2>
        <ul className="mt-10 grid gap-8 md:grid-cols-3">
          <li className="border-l-2 border-marca-coral pl-5"><h3 className="text-lg font-semibold">RIPS y factura electrónica</h3><p className="mt-2 text-muted-foreground">Mesial Hub incluye y genera RIPS y factura electrónica (Res. 948 de 2026).</p></li>
          <li className="border-l-2 border-marca-coral pl-5"><h3 className="text-lg font-semibold">RDA en FHIR</h3><p className="mt-2 text-muted-foreground">RDA en FHIR (Res. 1888 de 2025), listo para activar con tus credenciales.</p></li>
          <li className="border-l-2 border-marca-coral pl-5"><h3 className="text-lg font-semibold">Licencias y REPS</h3><p className="mt-2 text-muted-foreground">El tablero de licencias de rayos X y REPS te avisa antes de que venzan.</p></li>
        </ul>
      </section>

      <section id="seguridad" className="relative overflow-hidden bg-marca-tinta text-white [background-image:radial-gradient(44rem_26rem_at_8%_100%,color-mix(in_oklch,var(--marca-coral)_30%,transparent),transparent_70%),radial-gradient(36rem_22rem_at_100%_0,color-mix(in_oklch,var(--marca-coral)_14%,transparent),transparent_70%)]">
        <div className={seccion}>
          <h2 className={h2}>Seguridad desde el diseño</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {seguridad.map(([t, d]) => (
              <div key={t} className="vidrio-oscuro rounded-3xl p-6 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)] ring-1 ring-white/15">
                <h3 className="font-semibold"><span aria-hidden className="mr-2 inline-block size-2 rounded-full bg-marca-coral align-middle" />{t}</h3>
                <p className="mt-2 text-white/80">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section id="preguntas" className={seccion}>
        <h2 className={h2}>Preguntas frecuentes</h2>
        <div className="mt-8 max-w-3xl divide-y rounded-2xl border bg-card">
          {preguntas.map(([q, a]) => (
            <details key={q} className="group px-5">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-4 py-3 font-medium marker:content-none [&::-webkit-details-marker]:hidden">
                {q}
                <span aria-hidden className="text-marca-coral-texto transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="pb-4 text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link href="/demo" className={coral}>Habla con nosotros</Link>
        </div>
      </section>
    </>
  );
}

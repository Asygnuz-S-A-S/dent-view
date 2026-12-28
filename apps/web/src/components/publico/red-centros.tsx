import { Building2, FlaskConical, ScanLine, Stethoscope } from "lucide-react";

// Nombres ficticios: ningún centro real.
const centros = [
  { Icono: ScanLine, n: "Radiología Prisma", t: "Centro radiológico", tono: "tono-aqua", pos: "left-0 top-0" },
  { Icono: Building2, n: "Clínica Nogal", t: "Clínica odontológica", tono: "tono-lila", pos: "right-0 top-0" },
  { Icono: Stethoscope, n: "Consultorio Brisa", t: "Odontólogo particular", tono: "tono-cielo", pos: "bottom-0 left-0" },
  { Icono: FlaskConical, n: "Laboratorio Marfil", t: "Laboratorio dental", tono: "tono-lima", pos: "bottom-0 right-0" },
] as const;

/** Diagrama de la red: el símbolo de la marca al centro y cuatro centros de ejemplo alrededor. */
export function RedCentros() {
  return (
    <div role="img" aria-label="Diagrama: un centro radiológico, una clínica, un consultorio y un laboratorio de ejemplo conectados a través de Mesial Hub" className="relative mx-auto aspect-[4/5] w-full max-w-lg sm:aspect-square">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full text-marca-coral">
        {["M24 20 L50 50", "M76 20 L50 50", "M24 80 L50 50", "M76 80 L50 50"].map((d) => (
          <path key={d} d={d} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeDasharray="2 8" fill="none" vectorEffect="non-scaling-stroke" className="motion-safe:animate-[viajar_1.6s_linear_infinite]" />
        ))}
      </svg>
      <div className="absolute top-1/2 left-1/2 flex size-20 -translate-1/2 items-center justify-center rounded-[1.75rem] bg-marca-tinta shadow-xl ring-8 ring-card sm:size-28">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/mesial-hub-simbolo-blanco-coral.svg" alt="" width={256} height={256} loading="lazy" className="size-12 sm:size-16" />
      </div>
      {centros.map(({ Icono, n, t, tono, pos }) => (
        <div key={n} className={`${pos} absolute w-[44%] rounded-3xl bg-card shadow-md`}>
          <div className={`tono ${tono} flex flex-col items-center gap-2 rounded-3xl p-4 text-center sm:p-5`}>
          <span className="flex size-12 items-center justify-center rounded-2xl bg-white/70 shadow-xs dark:bg-white/10"><Icono className="size-6" /></span>
          <span className="text-sm leading-tight font-semibold sm:text-base">{n}</span>
          <span className="text-xs sm:text-sm">{t}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

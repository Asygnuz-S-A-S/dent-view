import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

// El tono colorea la tarjeta (vidrio) y el icono; la nota solo cuando significa algo malo (alerta o error).
const TONO = {
  primary: "", success: "", info: "", violet: "",
  warning: "text-warning-ink", danger: "text-danger-ink",
} as const;
const VIDRIO = {
  primary: "bg-card text-card-foreground", success: "tono tono-lima", info: "tono tono-cielo", violet: "tono tono-lila", warning: "tono tono-ambar", danger: "tono tono-rosa",
} as const;
const ICONO = {
  primary: "bg-violet-soft text-violet-ink", success: "bg-success-soft text-success-ink", info: "bg-info-soft text-info-ink",
  violet: "bg-violet-soft text-violet-ink", warning: "bg-warning-soft text-warning-ink", danger: "bg-danger-soft text-danger-ink",
} as const;
export type TonoKpi = keyof typeof TONO;

/** Indicador: etiqueta, cifra grande y nota; es un enlace si recibe `href`. El icono es solo apoyo visual. */
export function Kpi({ titulo, valor, nota, icono: Icono, tono = "primary", href, delta, className }: {
  titulo: string; valor: React.ReactNode; nota?: React.ReactNode; icono?: LucideIcon; tono?: TonoKpi; href?: string; delta?: React.ReactNode; className?: string;
}) {
  const cuerpo = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm text-muted-foreground">{titulo}</span>
        {Icono && <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", ICONO[tono])}><Icono className="size-4.5" aria-hidden /></span>}
      </div>
      <p className="mt-auto pt-1 text-2xl font-semibold tracking-tight tabular-nums @[13rem]:text-3xl">{valor}</p>
      {delta && <div className="mt-1">{delta}</div>}
      {nota && <p className={cn("mt-1 text-xs text-muted-foreground", TONO[tono])}>{nota}</p>}
    </>
  );
  const base = cn("@container flex flex-col rounded-3xl p-4 shadow-xs sm:p-5", VIDRIO[tono], className);
  return href ? (
    <Link href={href} className={cn(base, "transition duration-200 outline-none hover:shadow-md motion-safe:hover:-translate-y-1 motion-safe:active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ring")}>{cuerpo}</Link>
  ) : <div className={base}>{cuerpo}</div>;
}

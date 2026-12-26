import { Check } from "lucide-react";
import { ESTADOS_ORDEN, ETIQUETA_ESTADO_ORDEN, type EstadoOrden } from "@/lib/ordenes";
import { cn } from "@/lib/utils";

const PASOS = ESTADOS_ORDEN.filter((e) => e !== "CANCELADA");

/** Avance de la orden en 5 pasos, solo lectura, con lo que se está esperando. */
export function AvanceOrden({ estado, espera }: { estado: EstadoOrden; espera?: string | null }) {
  const cancelada = estado === "CANCELADA";
  const actual = PASOS.indexOf(estado as (typeof PASOS)[number]); // -1 si está cancelada
  return (
    <div className="space-y-3 rounded-xl bg-card p-4 shadow-xs">
      <ol aria-label="Avance de la orden" className="grid grid-cols-5 gap-1 sm:gap-2">
        {PASOS.map((p, i) => {
          const hecho = i < actual || (estado === "ENTREGADA" && i === actual);
          return (
            <li key={p} aria-current={i === actual ? "step" : undefined} className="min-w-0 space-y-1.5">
              <span aria-hidden className={cn("block h-1.5 rounded-full", i <= actual ? "bg-primary" : "bg-muted")} />
              <span className={cn("block text-center text-[0.6875rem] leading-tight text-balance break-words sm:text-xs", i === actual ? "font-semibold" : "text-muted-foreground", cancelada && "line-through")}>
                {hecho && <Check className="mr-0.5 inline size-3 max-sm:hidden" aria-hidden />}
                {ETIQUETA_ESTADO_ORDEN[p]}
                {hecho && <span className="sr-only"> (completado)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {cancelada && <p className="text-sm font-semibold text-destructive">Orden cancelada</p>}
      {espera && <p className="text-sm font-semibold">{espera}</p>}
    </div>
  );
}

import { Check } from "lucide-react";
import { ESTADOS_ORDEN, ETIQUETA_ESTADO_ORDEN, type EstadoOrden } from "@/lib/ordenes";
import { cn } from "@/lib/utils";

const PASOS = ESTADOS_ORDEN.filter((e) => e !== "CANCELADA");

/** Avance de la orden en 5 pasos, solo lectura, con lo que se está esperando. */
export function AvanceOrden({ estado, espera }: { estado: EstadoOrden; espera?: string | null }) {
  const cancelada = estado === "CANCELADA";
  const actual = PASOS.indexOf(estado as (typeof PASOS)[number]); // -1 si está cancelada
  return (
    <div className="space-y-3 rounded-2xl bg-card p-4 shadow-xs">
      <ol aria-label="Avance de la orden" className="grid grid-cols-5 gap-1 sm:gap-2">
        {PASOS.map((p, i) => {
          const hecho = i < actual || (estado === "ENTREGADA" && i === actual);
          return (
            <li key={p} aria-current={i === actual ? "step" : undefined} className="relative min-w-0 space-y-2">
              {i > 0 && <span aria-hidden className={cn("absolute top-[1.0625rem] right-[calc(50%+1.5rem)] left-[calc(-50%+1.5rem)] h-0.5 rounded-full", i <= actual ? "bg-success" : "bg-muted")} />}
              <span aria-hidden className={cn("mx-auto grid size-9 place-items-center rounded-full text-sm font-semibold tabular-nums", hecho ? "bg-success-soft text-success-ink" : i === actual ? "bg-primary text-primary-foreground ring-4 ring-primary/15" : "bg-muted text-muted-foreground")}>
                {hecho ? <Check className="size-4" /> : i + 1}
              </span>
              <span className={cn("block text-center text-[0.6875rem] leading-tight text-balance break-words sm:text-xs", i === actual ? "font-semibold" : "text-muted-foreground", cancelada && "line-through")}>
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

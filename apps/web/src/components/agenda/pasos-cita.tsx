"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { marcarAsistencia, marcarLlegada } from "@/app/(app)/agenda/actions";
import { Button } from "@/components/ui/button";
import { ETIQUETA_ESTADO_CITA, type EstadoCita } from "@/lib/agenda";
import { cn } from "@/lib/utils";

const PASOS = ["PROGRAMADA", "CONFIRMADA", "LLEGO", "ATENDIDA"] as const;
const QUE_SIGUE: Record<EstadoCita, string> = {
  PROGRAMADA: "Falta que el paciente confirme o llegue.",
  CONFIRMADA: "Espera al paciente y marca su llegada.",
  LLEGO: "El paciente está en sala. Al terminar, márcalo como atendido.",
  EN_ATENCION: "En atención. Al terminar, márcalo como atendido.",
  ATENDIDA: "Cita terminada.",
  NO_ASISTIO: "No asistió. Muévela a otra fecha para reagendar.",
  CANCELADA: "Cita cancelada.",
};

/** En qué va una cita y el único botón que la hace avanzar. `accionable`: solo citas de hoy o pasadas. */
export function PasosCita({ cita, accionable = true, secundaria, compacta, alActuar }: {
  cita: { id: string; estado: string; paciente: string }; accionable?: boolean; secundaria?: boolean; compacta?: boolean;
  /** Para fijar esta cita en el panel: si saltara a la siguiente, un segundo clic caería en otro paciente. */
  alActuar?: () => void;
}) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const queSigue = useRef<HTMLDivElement>(null);
  const estado = cita.estado as EstadoCita;
  const cerrada = estado === "NO_ASISTIO" || estado === "CANCELADA";
  // «En atención» comparte paso con «Llegó»: el paciente ya está en el centro.
  const actual = PASOS.indexOf((estado === "EN_ATENCION" ? "LLEGO" : estado) as (typeof PASOS)[number]);
  const porLlegar = estado === "PROGRAMADA" || estado === "CONFIRMADA";
  const correr = (accion: () => Promise<{ error?: string }>, ok: string) =>
    iniciar(async () => {
      alActuar?.();
      const r = await accion();
      if (r.error) return void toast.error(r.error);
      toast.success(ok);
      router.refresh();
      queSigue.current?.focus(); // el botón pulsado desaparece
    });
  return (
    <div className="space-y-4">
      {!cerrada && (
        <ol aria-label="Estado de la cita" className={cn("relative grid rounded-3xl bg-foreground/6 p-1", compacta ? "grid-cols-2 gap-1" : "grid-cols-2 gap-1 sm:grid-cols-4")}>
          {PASOS.map((p, i) => (
            <li key={p} aria-current={i === actual ? "step" : undefined}
              className={cn("flex h-10 items-center justify-center gap-1.5 rounded-3xl px-2 text-sm font-medium text-muted-foreground transition-colors duration-300", i < actual && "text-foreground", i === actual && "bg-primary text-primary-foreground shadow-sm")}>
              {i <= actual && <Check className="surgir size-4" aria-hidden />}
              {p === "LLEGO" && estado === "EN_ATENCION" ? ETIQUETA_ESTADO_CITA.EN_ATENCION : ETIQUETA_ESTADO_CITA[p]}
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div ref={queSigue} tabIndex={-1} className="min-w-0 flex-[1_1_12rem] outline-none">
          <p className="text-sm text-muted-foreground">Qué sigue</p>
          <p className="font-medium text-pretty">{QUE_SIGUE[estado] ?? ""}</p>
        </div>
        {accionable && !cerrada && estado !== "ATENDIDA" && (
          <div className="flex flex-wrap gap-2">
            {porLlegar && <Button type="button" variant="ghost" disabled={pendiente} onClick={() => correr(() => marcarAsistencia(cita.id, "NO_ASISTIO"), "Cita marcada como no asistida")}>No asistió</Button>}
            {porLlegar ? (
              <Button type="button" variant={secundaria ? "outline" : "default"} disabled={pendiente} onClick={() => correr(() => marcarLlegada(cita.id), "Paciente marcado como llegado")}>{pendiente ? "Guardando…" : "Llegó"}</Button>
            ) : (
              <Button type="button" variant={secundaria ? "outline" : "default"} disabled={pendiente} onClick={() => correr(() => marcarAsistencia(cita.id, "ATENDIDA"), "Cita atendida")}>{pendiente ? "Guardando…" : "Marcar atendida"}</Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { CalendarCheck2 } from "lucide-react";
import Link from "next/link";
import { ViewTransition } from "react";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { Button } from "@/components/ui/button";
import { horaTexto, utcABogota } from "@/lib/agenda";

export type CitaSiguiente = {
  inicio: Date; profesionalId: string | null;
  sala: { nombre: string }; paciente: { id: string; nombre: string };
};

/** Tarjeta protagonista del especialista: a quién atiende ahora y su única acción. Sin datos clínicos. */
export function SiguientePaciente({ cita, accion, hrefAgenda }: {
  cita?: CitaSiguiente; accion?: { href: string; label: string }; hrefAgenda?: string;
}) {
  return (
    <section aria-labelledby="titulo-siguiente" className="rounded-3xl bg-card bg-linear-to-br from-info-soft to-transparent to-60% p-5 shadow-sm sm:p-6">
      <h2 id="titulo-siguiente" className="text-sm font-medium text-muted-foreground">Siguiente paciente</h2>
      {cita ? (
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <ViewTransition name={`paciente-${cita.paciente.id}`} default="none" share="vt-viaje">
              <p className="w-fit max-w-full text-2xl font-semibold tracking-tight break-words capitalize sm:text-3xl">{cita.paciente.nombre.toLowerCase()}</p>
            </ViewTransition>
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">{horaTexto(utcABogota(cita.inicio).minutos)} · {cita.sala.nombre}</p>
            {!cita.profesionalId && <p className="mt-1 text-sm font-medium">Sin profesional asignado</p>}
          </div>
          {accion && <Button asChild><Link href={accion.href}>{accion.label}</Link></Button>}
        </div>
      ) : (
        <EstadoVacio icono={CalendarCheck2} titulo="No tienes más pacientes hoy" className="py-6" accion={hrefAgenda && <Button asChild><Link href={hrefAgenda}>Abrir agenda</Link></Button>} />
      )}
    </section>
  );
}

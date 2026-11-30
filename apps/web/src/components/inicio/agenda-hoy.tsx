import { CalendarDays, ChevronRight } from "lucide-react";
import Link from "next/link";
import { BadgeCita } from "@/components/comunes/estado-badge";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { BotonLlegada } from "@/components/inicio/boton-llegada";
import { Button } from "@/components/ui/button";
import { horaTexto, utcABogota } from "@/lib/agenda";

export type CitaHoy = {
  id: string; inicio: Date; estado: string;
  sala: { nombre: string }; paciente: { id: string; nombre: string } | null;
};

/** Lista inset de las citas de hoy. Solo hora, paciente, sala y estado: nunca notas ni datos clínicos (M5). */
export function AgendaHoy({ titulo, descripcion, citas, destacada, llegada, enlacePaciente, hrefAgenda, max = 8 }: {
  titulo: string; descripcion?: string; citas: CitaHoy[]; destacada?: string; llegada?: boolean; enlacePaciente?: boolean; hrefAgenda?: string; max?: number;
}) {
  return (
    <section aria-labelledby="titulo-agenda-hoy" className="min-w-0 rounded-2xl bg-card p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="space-y-1">
          <h2 id="titulo-agenda-hoy" className="text-lg font-semibold tracking-tight">{titulo}</h2>
          <p className="text-sm text-muted-foreground">{descripcion ?? (citas.length ? `${citas.length} ${citas.length === 1 ? "cita" : "citas"}` : "Sin citas programadas")}</p>
        </div>
        {hrefAgenda && <Button asChild size="sm" variant="ghost"><Link href={hrefAgenda}>Abrir agenda <ChevronRight /></Link></Button>}
      </div>
      {citas.length === 0 ? (
        <EstadoVacio icono={CalendarDays} titulo="No hay citas para hoy" descripcion="Las citas nuevas aparecen aquí." className="py-6" />
      ) : (
        <ol className="divide-y">
          {citas.slice(0, max).map((c) => {
            const nombre = c.paciente?.nombre.toLowerCase();
            const siguiente = c.id === destacada;
            const porLlegar = llegada && (c.estado === "PROGRAMADA" || c.estado === "CONFIRMADA");
            return (
              <li key={c.id} className={siguiente ? "-mx-2 flex items-center gap-3 rounded-xl bg-primary/5 px-2 py-3 text-sm" : "flex items-center gap-3 py-2.5 text-sm"}>
                <span className="w-12 shrink-0 font-medium tabular-nums">{horaTexto(utcABogota(c.inicio).minutos)}</span>
                <span className="min-w-0 flex-1">
                  {siguiente && <span className="block text-xs font-medium text-primary">Siguiente paciente</span>}
                  {c.paciente && enlacePaciente ? (
                    <Link href={`/pacientes/${c.paciente.id}`} className="block truncate py-3 font-medium capitalize underline-offset-4 hover:underline">{nombre}</Link>
                  ) : c.paciente ? (
                    <span className="block truncate font-medium capitalize">{nombre}</span>
                  ) : <span className="block truncate text-muted-foreground">Sin paciente</span>}
                  <span className="block truncate text-xs text-muted-foreground">{c.sala.nombre}</span>
                </span>
                {porLlegar ? <BotonLlegada citaId={c.id} paciente={nombre ?? "paciente"} /> : <BadgeCita estado={c.estado} />}
              </li>
            );
          })}
        </ol>
      )}
      {citas.length > max && <p className="pt-2 text-xs text-muted-foreground">Y {citas.length - max} más en la agenda.</p>}
    </section>
  );
}

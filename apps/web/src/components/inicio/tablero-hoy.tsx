"use client";

import { CalendarCheck2, CalendarDays, ChevronRight, ClipboardList, HandCoins } from "lucide-react";
import Link from "next/link";
import { useRef, useState, ViewTransition } from "react";
import { PasosCita } from "@/components/agenda/pasos-cita";
import { BadgeCita } from "@/components/comunes/estado-badge";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { BotonLlegada } from "@/components/inicio/boton-llegada";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type CitaTablero = { id: string; hora: string; estado: string; sala: string; paciente: { id: string; nombre: string } | null; sinProfesional?: boolean };
export type FilaTablero = { id: string; href: string; numero: string; nombre: string; detalle: string };

const TONOS = ["tono-aqua", "tono-lila", "tono-lima", "tono-cielo"];
const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";
const Inicial = ({ nombre, i }: { nombre: string; i: number }) => (
  <span className={cn("tono flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold", TONOS[i % TONOS.length])} aria-hidden>{iniciales(nombre)}</span>
);
const FILA = "flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl p-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LISTA = "space-y-1 lg:max-h-[34rem] lg:overflow-y-auto";

/** Inicio en dos columnas: a la izquierda el día (citas, órdenes y cuentas), a la derecha la cita elegida y qué hacer con ella. Sin datos clínicos (M5). */
export function TableroHoy({ titulo, citas, siguienteId, llegada, ficha, evolucion, hrefAgenda, ordenes, cobros, children }: {
  titulo: string; citas: CitaTablero[]; siguienteId?: string; llegada?: boolean; ficha: boolean; evolucion?: boolean; hrefAgenda?: string;
  ordenes?: { filas: FilaTablero[]; total: number; href?: string }; cobros?: { filas: FilaTablero[]; total: number; href?: string }; children?: React.ReactNode;
}) {
  const [elegida, setElegida] = useState<string | null>(null);
  const detalle = useRef<HTMLDivElement>(null);
  const porId = (id?: string | null) => citas.find((c) => c.id === id);
  // Mientras nadie elija, sigue sola a la próxima cita del día.
  const cita = porId(elegida) ?? porId(siguienteId);
  const elegir = (id: string) => {
    setElegida(id);
    // En una sola columna el detalle queda debajo de la lista: se lleva la vista hasta él.
    if (window.innerWidth < 1024) requestAnimationFrame(() => detalle.current?.scrollIntoView({ block: "center" }));
  };
  const lista = (vacio: React.ReactNode, x?: { filas: FilaTablero[]; total: number; href?: string }) =>
    !x?.filas.length ? vacio : (
      <>
        <ul className={LISTA}>
          {x.filas.map((f, i) => (
            <li key={f.id}>
              <Link href={f.href} className={cn(FILA, "transition-colors hover:bg-foreground/5")}>
                <Inicial nombre={f.nombre} i={i} />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium capitalize">{f.nombre.toLowerCase()}</span><span className="block text-xs text-muted-foreground tabular-nums">{f.numero}</span></span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{f.detalle}</span>
              </Link>
            </li>
          ))}
        </ul>
        {x.href && <Button asChild variant="ghost" className="mt-2 w-full"><Link href={x.href}>Ver todas <ChevronRight /></Link></Button>}
      </>
    );

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(18rem,5fr)_minmax(0,8fr)] lg:gap-5">
      <section aria-labelledby="titulo-hoy" className="min-w-0 rounded-3xl bg-card p-3 shadow-xs sm:p-4 lg:sticky lg:top-20">
        <div className="mb-2 flex min-h-10 items-center justify-between gap-2 px-2">
          <h2 id="titulo-hoy" className="text-lg font-semibold tracking-tight">{titulo}</h2>
          {hrefAgenda && <Button asChild size="sm" variant="ghost"><Link href={hrefAgenda}>Abrir agenda <ChevronRight /></Link></Button>}
        </div>
        <Tabs defaultValue="hoy">
          {ordenes && (
            <TabsList className="mb-1 w-full bg-foreground/6 shadow-none max-md:h-[51px]!">
              <TabsTrigger value="hoy">Hoy {citas.length}</TabsTrigger>
              <TabsTrigger value="ordenes">Por agendar {ordenes.total}</TabsTrigger>
              {cobros && <TabsTrigger value="cobros">Por cobrar {cobros.total}</TabsTrigger>}
            </TabsList>
          )}
          {/* forceMount: aria-controls siempre apunta a un panel que existe. */}
          <TabsContent value="hoy" forceMount className="data-[state=inactive]:hidden">
            {citas.length === 0 ? <EstadoVacio icono={CalendarDays} titulo="No hay citas para hoy" descripcion="Las citas nuevas aparecen aquí." className="py-8" /> : (
              <ol className={LISTA}>
                {citas.map((c, i) => {
                  const nombre = c.paciente?.nombre.toLowerCase() ?? "sin paciente";
                  const activa = c.id === cita?.id;
                  return (
                    <li key={c.id} className={cn("flex items-center gap-2 rounded-2xl pr-2 transition-colors duration-300", activa ? "tono tono-aqua shadow-xs" : "hover:bg-foreground/5")}>
                      <button type="button" aria-pressed={activa} onClick={() => elegir(c.id)} className={FILA}>
                        <Inicial nombre={nombre} i={i} />
                        <span className="min-w-0"><span className="block truncate font-medium capitalize">{nombre}</span><span className="block truncate text-xs text-muted-foreground tabular-nums">{c.hora} · {c.sala}</span></span>
                      </button>
                      {llegada && (c.estado === "PROGRAMADA" || c.estado === "CONFIRMADA") ? <BotonLlegada citaId={c.id} paciente={nombre} /> : <BadgeCita estado={c.estado} />}
                    </li>
                  );
                })}
              </ol>
            )}
          </TabsContent>
          {ordenes && <TabsContent value="ordenes" forceMount className="data-[state=inactive]:hidden">{lista(<EstadoVacio icono={ClipboardList} titulo="Nada por agendar" descripcion="Las órdenes nuevas aparecen aquí hasta que tengan cita." className="py-8" />, ordenes)}</TabsContent>}
          {ordenes && cobros && <TabsContent value="cobros" forceMount className="data-[state=inactive]:hidden">{lista(<EstadoVacio icono={HandCoins} titulo="Nada por cobrar" descripcion="Las cuentas con saldo aparecen aquí." className="py-8" />, cobros)}</TabsContent>}
        </Tabs>
      </section>

      <div className="min-w-0 space-y-4">
        <div ref={detalle} className="scroll-mt-20 space-y-4">
          <section aria-labelledby="titulo-cita" className="tono tono-aqua rounded-3xl p-5 shadow-sm sm:p-7">
            <h2 id="titulo-cita" className="text-sm font-medium">{!cita || cita.id === siguienteId ? "Siguiente paciente" : "Cita elegida"}</h2>
            {cita ? (
              <div key={cita.id} className="surgir mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
                <div className="min-w-0 flex-[1_1_16rem]">
                  <ViewTransition name={cita.paciente ? `paciente-${cita.paciente.id}` : undefined} default="none" share="vt-viaje">
                    <p className="w-fit max-w-full text-2xl font-semibold tracking-tight break-words capitalize sm:text-4xl">{cita.paciente?.nombre.toLowerCase() ?? "Sin paciente"}</p>
                  </ViewTransition>
                  <p className="mt-1 text-sm">{cita.sala}{cita.sinProfesional && " · Sin profesional asignado"}</p>
                  {cita.paciente && ficha && (
                    <div className="mt-5 flex flex-wrap gap-2">
                      {evolucion && <Button asChild><Link href={`/pacientes/${cita.paciente.id}?tab=evolucion#secciones`}>Registrar evolución</Link></Button>}
                      <Button asChild variant="outline"><Link href={`/pacientes/${cita.paciente.id}`}>Abrir ficha</Link></Button>
                    </div>
                  )}
                </div>
                <p className="text-5xl leading-none font-semibold tracking-tighter tabular-nums sm:text-6xl"><span className="sr-only">Hora: </span>{cita.hora}</p>
              </div>
            ) : (
              <EstadoVacio icono={CalendarCheck2} titulo={citas.length ? "No quedan pacientes por atender hoy" : "Sin pacientes hoy"} descripcion={citas.length ? "Elige una cita de la lista para verla." : undefined} className="py-6" />
            )}
          </section>
          {cita && (
            <section aria-label="Avance de la cita" className="rounded-3xl bg-card p-4 shadow-xs sm:p-5">
              <PasosCita cita={{ id: cita.id, estado: cita.estado, paciente: cita.paciente?.nombre ?? "" }} secundaria={evolucion} alActuar={() => setElegida(cita.id)} />
            </section>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

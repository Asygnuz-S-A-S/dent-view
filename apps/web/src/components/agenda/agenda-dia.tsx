"use client";

import { CalendarIcon, CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { es } from "date-fns/locale";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { guardarCita, marcarLlegada } from "@/app/(app)/agenda/actions";
import { PacienteCombobox, type PacienteOpcion } from "@/components/ordenes/paciente-combobox";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { ConfirmarAccion } from "@/components/comunes/confirmar-accion";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  COLOR_ESTADO_CITA, COLORES_SALA, DURACIONES, ESTADOS_CITA, ETIQUETA_ESTADO_CITA, FIN_DIA_MIN, horaTexto,
  INICIO_DIA_MIN, PASO_MIN, primeraFranjaLibre, type EstadoCita,
} from "@/lib/agenda";
import { fechaLargaDeIso } from "@/lib/fechas";
import { numeroOrden } from "@/lib/ordenes";
import { cn } from "@/lib/utils";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { TransicionFiltro } from "@/components/comunes/transicion-filtro";

type Sala = { id: string; nombre: string; color: string };
type OrdenOpcion = { id: string; numero: number; pacienteId: string; servicios: string[] };
type Cita = {
  id: string; salaId: string; pacienteId: string; pacienteNombre: string; ordenId: string | null;
  servicios: string[]; inicioMin: number; duracion: number; estado: string; notas: string | null; alertas: string | null;
};
type Borrador = { id?: string; salaId: string; inicioMin: number; pacienteId: string; ordenId: string; duracion: number; notas: string; estado: string; buscar?: boolean };

const ALTO = 28; // px por franja de 15 min
const FRANJAS = Array.from({ length: (FIN_DIA_MIN - INICIO_DIA_MIN) / PASO_MIN }, (_, i) => INICIO_DIA_MIN + i * PASO_MIN);
const sumarDias = (f: string, n: number) => new Date(Date.parse(`${f}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export function AgendaDia({ fecha, hoy, salas: todasSalas, salaFiltro, citas, pacientes, ordenes, alertasPacientes, ordenInicial, pacienteInicial, nuevaInicial, puedeOrdenar }: {
  fecha: string; hoy: string; salas: Sala[]; salaFiltro: string; citas: Cita[]; pacientes: PacienteOpcion[]; ordenes: OrdenOpcion[];
  alertasPacientes: Record<string, string>; ordenInicial: string | null; pacienteInicial: string | null;
  /** `?nueva=1`: abre «Nueva cita» en la primera franja libre con el buscador de paciente listo. */
  nuevaInicial: boolean; puedeOrdenar: boolean;
}) {
  const router = useRouter();
  // El filtro `?sala=` solo recorta las columnas; el diálogo de cita sigue ofreciendo todas las salas.
  const salas = salaFiltro ? todasSalas.filter((s) => s.id === salaFiltro) : todasSalas;
  const sufijo = salaFiltro ? `&sala=${salaFiltro}` : "";
  const orden0 = ordenInicial ? ordenes.find((o) => o.id === ordenInicial) : undefined;
  // «Nueva cita», ?orden= y ?paciente= proponen la primera franja libre de la primera sala (desde ahora, si es hoy).
  const franjaPropuesta = () => {
    const l = new Date(Date.now() - 5 * 3600_000);
    return primeraFranjaLibre(citas, salas[0].id, fecha === hoy ? l.getUTCHours() * 60 + l.getUTCMinutes() : INICIO_DIA_MIN) ?? INICIO_DIA_MIN;
  };
  const [borrador, setBorrador] = useState<Borrador | null>(() => {
    const pacienteId = orden0?.pacienteId ?? pacienteInicial;
    return pacienteId && salas[0]
      ? { salaId: salas[0].id, inicioMin: franjaPropuesta(), pacienteId, ordenId: orden0?.id ?? "", duracion: 30, notas: "", estado: "PROGRAMADA" }
      : null;
  });
  // El Sheet se monta sin Trigger: se guarda quién lo abrió para devolverle el foco al cerrar.
  const disparador = useRef<HTMLElement | null>(null);
  const botonNueva = useRef<HTMLButtonElement>(null);
  const hubo = useRef(false);
  const abrirDesde = (b: Borrador, el: HTMLElement | null) => { disparador.current = el; setBorrador(b); };
  useEffect(() => {
    if (borrador) { hubo.current = true; return; }
    if (!hubo.current) return;
    hubo.current = false;
    const t = setTimeout(() => (disparador.current?.isConnected ? disparador.current : botonNueva.current)?.focus());
    return () => clearTimeout(t);
  }, [borrador]);
  const nuevaRapida = (el: HTMLElement | null) => {
    if (!salas[0]) return;
    disparador.current = el;
    setBorrador({ salaId: salas[0].id, inicioMin: franjaPropuesta(), pacienteId: "", ordenId: "", duracion: 30, notas: "", estado: "PROGRAMADA", buscar: true });
  };
  // Se limpia el parámetro para que un nuevo «?nueva=1» (p. ej. desde la paleta) vuelva a abrirla.
  useEffect(() => {
    if (!nuevaInicial) return;
    nuevaRapida(botonNueva.current);
    router.replace(`/agenda?fecha=${fecha}${sufijo}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nuevaInicial]);
  const [salaVista, setSalaVista] = useState(salas[0]?.id ?? ""); // en móvil se ve una sala a la vez
  const [llegando, iniciarLlegada] = useTransition();
  const llego = (id: string) =>
    iniciarLlegada(async () => {
      const r = await marcarLlegada(id);
      if (r.error) return void toast.error(r.error);
      toast.success("Paciente marcado como llegado");
      router.refresh();
    });
  const [ahora, setAhora] = useState<number | null>(null);
  const [calAbierto, setCalAbierto] = useState(false);

  useEffect(() => {
    // La hora actual se calcula en el cliente (en Bogotá) para no desajustar la hidratación.
    const tick = () => {
      const l = new Date(Date.now() - 5 * 3600_000);
      setAhora(l.getUTCHours() * 60 + l.getUTCMinutes());
    };
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, []);

  const [cargando, iniciarDia] = useTransition();
  const ir = (f: string) => iniciarDia(() => router.push(`/agenda?fecha=${f}${sufijo}`, { transitionTypes: ["filtro"] }));
  const titulo = fechaLargaDeIso(fecha);
  const lineaAhora = fecha === hoy && ahora !== null && ahora >= INICIO_DIA_MIN && ahora <= FIN_DIA_MIN;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="icon" aria-label="Día anterior"><Link href={`/agenda?fecha=${sumarDias(fecha, -1)}${sufijo}`} transitionTypes={["filtro"]}><ChevronLeft /></Link></Button>
        <Button asChild variant="outline"><Link href={`/agenda?fecha=${hoy}${sufijo}`} transitionTypes={["filtro"]}>Hoy</Link></Button>
        <Button asChild variant="outline" size="icon" aria-label="Día siguiente"><Link href={`/agenda?fecha=${sumarDias(fecha, 1)}${sufijo}`} transitionTypes={["filtro"]}><ChevronRight /></Link></Button>
        <Popover open={calAbierto} onOpenChange={setCalAbierto}>
          <PopoverTrigger asChild>
            <Button variant="outline" aria-label={`Elegir fecha: ${titulo}`}><CalendarIcon /> <span className="first-letter:uppercase">{titulo}</span></Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              locale={es}
              selected={new Date(`${fecha}T12:00:00`)}
              defaultMonth={new Date(`${fecha}T12:00:00`)}
              onSelect={(d) => {
                if (!d) return;
                setCalAbierto(false);
                ir(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
              }}
            />
          </PopoverContent>
        </Popover>
        <Button ref={botonNueva} className="ml-auto" onClick={(e) => nuevaRapida(e.currentTarget)} disabled={salas.length === 0}><CalendarPlus /> Nueva cita</Button>
      </div>

      {salas.length === 0 ? (
        <EstadoVacio className="rounded-xl bg-card shadow-xs" titulo="No hay salas activas" descripcion="Un administrador puede crearlas en Salas y ajustes." />
      ) : (
        <>
        <div className="md:hidden">
          {salas.length <= 3 ? (
            // Control segmentado; con onValueChange se ignora el "vacío" para no quedarse sin sala.
            <ToggleGroup type="single" variant="outline" aria-label="Sala" value={salaVista} onValueChange={(v) => v && setSalaVista(v)} className="w-full" spacing={0}>
              {salas.map((s) => <ToggleGroupItem key={s.id} value={s.id} className="flex-1">{s.nombre}</ToggleGroupItem>)}
            </ToggleGroup>
          ) : (
            <>
              <Label htmlFor="sala-vista" className="sr-only">Sala</Label>
              <Select value={salaVista} onValueChange={setSalaVista}>
                <SelectTrigger id="sala-vista" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{salas.map((s) => <SelectItem key={s.id} value={s.id}>{s.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </>
          )}
        </div>
        <TransicionFiltro>
        <div className="max-h-[75svh] overflow-auto rounded-2xl bg-card shadow-xs transition-opacity aria-busy:opacity-60 aria-busy:delay-150" aria-busy={cargando}>
          <div
            className="grid max-md:grid-cols-[3.5rem_1fr] md:min-w-[40rem] md:grid-cols-[3.5rem_repeat(var(--salas),minmax(10rem,1fr))]"
            style={{ "--salas": salas.length } as React.CSSProperties}
          >
            <div className="sticky top-0 z-20 border-b border-border/50 bg-card" />
            {salas.map((s) => (
              <div key={s.id} className={cn("sticky top-0 z-20 flex items-center gap-2 border-b border-l border-border/50 bg-card px-3 py-3 text-sm font-semibold", s.id !== salaVista && "max-md:hidden")}>
                <span className={cn("size-3 rounded-full", COLORES_SALA[s.color] ?? "bg-zinc-400")} aria-hidden /> {s.nombre}
              </div>
            ))}

            <div className="relative" style={{ height: FRANJAS.length * ALTO }}>
              {FRANJAS.filter((m) => m % 60 === 0).map((m) => (
                <span key={m} className="absolute right-2 -translate-y-1/2 text-xs text-muted-foreground" style={{ top: ((m - INICIO_DIA_MIN) / PASO_MIN) * ALTO + (m === INICIO_DIA_MIN ? 8 : 0) }}>
                  {horaTexto(m)}
                </span>
              ))}
            </div>
            {salas.map((s) => (
              <div key={s.id} className={cn("relative border-l border-border/40", s.id !== salaVista && "max-md:hidden")} style={{ height: FRANJAS.length * ALTO }}>
                {FRANJAS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    data-area-tactil
                    aria-label={`Agendar en ${s.nombre} a las ${horaTexto(m)}`}
                    onClick={(e) => abrirDesde({ salaId: s.id, inicioMin: m, pacienteId: "", ordenId: "", duracion: 30, notas: "", estado: "PROGRAMADA" }, e.currentTarget)}
                    className={cn("block w-full cursor-pointer hover:bg-primary/5 focus-visible:bg-muted", m % 60 === 0 && "border-t border-border/50")}
                    style={{ height: ALTO }}
                  />
                ))}
                {citas.filter((c) => c.salaId === s.id).map((c) => {
                  const pendienteLlegada = c.estado === "PROGRAMADA" || c.estado === "CONFIRMADA";
                  return (
                    <div
                      key={c.id}
                      className={cn("absolute inset-x-1 overflow-hidden rounded-xl text-xs shadow-xs", COLOR_ESTADO_CITA[c.estado as EstadoCita])}
                      style={{ top: ((c.inicioMin - INICIO_DIA_MIN) / PASO_MIN) * ALTO + 1, height: (c.duracion / PASO_MIN) * ALTO - 2 }}
                    >
                      <button
                        type="button"
                        onClick={(e) => abrirDesde({ id: c.id, salaId: c.salaId, inicioMin: c.inicioMin, pacienteId: c.pacienteId, ordenId: c.ordenId ?? "", duracion: c.duracion, notas: c.notas ?? "", estado: c.estado }, e.currentTarget)}
                        className={cn("block size-full px-2 py-1 text-left", pendienteLlegada && "pr-14")}
                      >
                        <div className="flex items-center gap-1 font-medium">
                          {c.alertas && <TriangleAlert className="size-3.5 shrink-0 text-red-600 dark:text-red-400" aria-hidden />}
                          <span className="truncate capitalize">{c.pacienteNombre.toLowerCase()}</span>
                        </div>
                        <div className="truncate opacity-80">{horaTexto(c.inicioMin)} · {ETIQUETA_ESTADO_CITA[c.estado as EstadoCita]}</div>
                        {c.alertas && c.duracion < 45 && <span className="sr-only">Alerta: {c.alertas}</span>}
                        {c.alertas && c.duracion >= 45 && <div className="truncate font-medium text-red-700 dark:text-red-300">{c.alertas}</div>}
                        {c.servicios.length > 0 && c.duracion >= 45 && <div className="truncate opacity-80">{c.servicios.join(", ")}</div>}
                      </button>
                      {pendienteLlegada && fecha === hoy && (
                        <Button type="button" size="sm" variant="secondary" disabled={llegando} onClick={() => llego(c.id)} data-area-tactil className="absolute right-1 top-1 h-6 min-w-6 px-2 text-[11px] before:absolute before:-inset-x-2 before:-inset-y-1 max-md:before:-inset-y-2" aria-label={`Llegó: marcar llegada de ${c.pacienteNombre.toLowerCase()}`}>
                          Llegó
                        </Button>
                      )}
                    </div>
                  );
                })}
                {lineaAhora && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-red-500" style={{ top: ((ahora! - INICIO_DIA_MIN) / PASO_MIN) * ALTO }} />
                )}
              </div>
            ))}
          </div>
        </div>
        </TransicionFiltro>
        </>
      )}

      {borrador && (
        <CitaDialog
          key={borrador.id ?? `${borrador.salaId}-${borrador.inicioMin}`}
          inicial={borrador}
          fecha={fecha}
          salas={todasSalas}
          pacientes={pacientes}
          ordenes={ordenes}
          alertas={alertasPacientes}
          puedeOrdenar={puedeOrdenar}
          cerrar={() => setBorrador(null)}
        />
      )}
    </>
  );
}

function CitaDialog({ inicial, fecha, salas, pacientes, ordenes, alertas, puedeOrdenar, cerrar }: {
  inicial: Borrador; fecha: string; salas: Sala[]; pacientes: PacienteOpcion[]; ordenes: OrdenOpcion[]; alertas: Record<string, string>; puedeOrdenar: boolean; cerrar: () => void;
}) {
  const router = useRouter();
  const movil = useIsMobile();
  const [b, setB] = useState(inicial);
  const [dia, setDia] = useState(fecha); // se puede agendar o mover a otro día sin salir del diálogo
  const [confirmando, setConfirmando] = useState(false);
  const [mas, setMas] = useState(!!inicial.ordenId || !!inicial.notas);
  const [pendiente, iniciar] = useTransition();
  const set = (p: Partial<Borrador>) => setB((x) => ({ ...x, ...p }));
  const delPaciente = ordenes.filter((o) => o.pacienteId === b.pacienteId);
  const sucio = dia !== fecha || JSON.stringify({ ...b, buscar: 0 }) !== JSON.stringify({ ...inicial, buscar: 0 });

  // El servidor la reprograma; aquí solo se avisa.
  const reprograma = !!b.id && (inicial.estado === "NO_ASISTIO" || inicial.estado === "CANCELADA") && b.estado === inicial.estado && (dia !== fecha || b.inicioMin !== inicial.inicioMin);

  const guardar = () =>
    iniciar(async () => {
      const r = await guardarCita({
        id: b.id, salaId: b.salaId, pacienteId: b.pacienteId, ordenId: b.ordenId || null, fecha: dia,
        inicioMin: b.inicioMin, duracion: b.duracion, notas: b.notas, estado: b.id ? (b.estado as EstadoCita) : undefined,
      });
      if (r.error) return void toast.error(r.error);
      toast.success(b.id ? "Cita actualizada" : "Cita creada");
      if (dia !== fecha) router.push(`/agenda?fecha=${dia}`, { transitionTypes: ["filtro"] });
      else router.refresh();
      cerrar();
    });

  return (
    <>
    {/* Esc, el fondo o la X con cambios piden confirmar; "Cancelar" con cambios pide lo mismo. */}
    <Sheet open onOpenChange={(o) => { if (o) return; if (sucio) setConfirmando(true); else cerrar(); }}>
      <SheetContent side={movil ? "bottom" : "right"} className="gap-0 p-0 sm:max-w-md">
        <SheetHeader className="pr-12"><SheetTitle className="text-lg">{b.id ? "Editar cita" : "Nueva cita"}</SheetTitle></SheetHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
          <div className="space-y-2">
            <Label htmlFor="cita-paciente">Paciente</Label>
            <PacienteCombobox id="cita-paciente" pacientes={pacientes} value={b.pacienteId} onChange={(id) => set({ pacienteId: id, ordenId: "" })} abiertoInicial={inicial.buscar} />
          </div>
          {b.id && b.pacienteId && (
            <div className="-mt-2 flex gap-4 text-sm">
              <Link href={`/pacientes/${b.pacienteId}`} className="rounded underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">Abrir ficha</Link>
              {puedeOrdenar && <Link href={`/ordenes/nueva?paciente=${b.pacienteId}`} className="rounded underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">Nueva orden</Link>}
            </div>
          )}
          {alertas[b.pacienteId] && (
            <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> <span><strong>Alerta del paciente:</strong> {alertas[b.pacienteId]}</span>
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="cita-fecha">Fecha de la cita</Label>
            <Input id="cita-fecha" type="date" required value={dia} onChange={(e) => setDia(e.target.value)} />
          </div>
          {reprograma && <p role="status" className="text-sm text-muted-foreground">Al cambiar fecha u hora, la cita vuelve a «Programada».</p>}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="cita-inicio">Inicio</Label>
              <Select value={String(b.inicioMin)} onValueChange={(v) => set({ inicioMin: Number(v) })}>
                <SelectTrigger id="cita-inicio" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{FRANJAS.map((m) => <SelectItem key={m} value={String(m)}>{horaTexto(m)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cita-duracion">Duración</Label>
              <Select value={String(b.duracion)} onValueChange={(v) => set({ duracion: Number(v) })}>
                <SelectTrigger id="cita-duracion" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{DURACIONES.map((d) => <SelectItem key={d} value={String(d)}>{d} min</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cita-sala">Sala</Label>
            <Select value={b.salaId} onValueChange={(v) => set({ salaId: v })}>
              <SelectTrigger id="cita-sala" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{salas.map((s) => <SelectItem key={s.id} value={s.id}>{s.nombre}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {b.id && (
            <div className="space-y-2">
              <Label htmlFor="cita-estado">Estado</Label>
              <Select value={b.estado} onValueChange={(v) => set({ estado: v })}>
                <SelectTrigger id="cita-estado" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{ESTADOS_CITA.map((e) => <SelectItem key={e} value={e}>{ETIQUETA_ESTADO_CITA[e]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <details open={mas} onToggle={(e) => setMas(e.currentTarget.open)} className="group rounded-xl bg-muted/50 px-3 py-1">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              Más datos <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
            </summary>
            <div className="space-y-4 pb-3 pt-2">
              <div className="space-y-2">
                <Label htmlFor="cita-orden">Orden (opcional)</Label>
                <Select value={b.ordenId || "ninguna"} onValueChange={(v) => set({ ordenId: v === "ninguna" ? "" : v })} disabled={!b.pacienteId}>
                  <SelectTrigger id="cita-orden" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ninguna">Sin orden</SelectItem>
                    {delPaciente.map((o) => <SelectItem key={o.id} value={o.id}>{numeroOrden(o.numero)} · {o.servicios.join(", ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cita-notas">Notas</Label>
                <Textarea id="cita-notas" value={b.notas} onChange={(e) => set({ notas: e.target.value })} />
              </div>
            </div>
          </details>
        </div>
        <SheetFooter className="mt-0 flex-row flex-wrap justify-end border-t border-(--vidrio-borde)">
          <Button variant="outline" onClick={() => (sucio ? setConfirmando(true) : cerrar())}>Cancelar</Button>
          <Button disabled={pendiente || !b.pacienteId || !dia} onClick={guardar}>{pendiente ? "Guardando…" : "Guardar"}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
    <ConfirmarAccion open={confirmando} onOpenChange={setConfirmando} titulo="¿Descartar lo escrito?" descripcion="Si cierras ahora, se pierden los cambios de esta cita." confirmar="Descartar" onConfirmar={cerrar} />
    </>
  );
}

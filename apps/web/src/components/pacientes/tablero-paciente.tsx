import { prisma } from "@dent-view/db";
import { Cake, Mail, MapPin, Phone, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { CompletarDatos, IrAPestana } from "@/components/pacientes/acciones-paciente";
import { AlertasClinicas } from "@/components/pacientes/alertas-clinicas";
import { FotoPaciente } from "@/components/pacientes/foto-paciente";
import { HojaDeVida } from "@/components/pacientes/hoja-de-vida";
import { ImagenEstudio, type ImagenFicha } from "@/components/pacientes/imagen-estudio";
import { Odontograma } from "@/components/pacientes/odontograma";
import type { PacienteForm } from "@/components/pacientes/paciente-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ETIQUETA_ESTADO_CITA } from "@/lib/agenda";
import { cop } from "@/lib/precios";
import { fechaCorta, fechaDeEstudio, fechaHoraCompleta } from "@/lib/fechas";
import type { Alerta } from "@/lib/historia-clinica";
import { ETIQUETA_ESTADO_ORDEN, numeroOrden, VARIANTE_ESTADO_ORDEN } from "@/lib/ordenes";
import { ordenarHoja, type EntradaHoja } from "@/lib/pacientes-hoja";

const DOS_D = ["PX", "DX", "CR", "IO"];

type Estudio = { id: string; studyInstanceUid: string; modalidad: string | null; fechaEstudio: Date | null; creadoEn: Date; superficieKey: string | null };
type Radiografia = { id: string; mime: string; creadoEn: Date };

/** Lo más reciente entre radiografías subidas y estudios 2D; si no hay ninguno, el corte central del último CBCT. */
export function fuentesDeImagen(radiografias: Radiografia[], estudios: Estudio[]): (ImagenFicha & { estudioId?: string })[] {
  const partes = (e: Estudio) => e.modalidad?.split("/") ?? [];
  const cuando = (e: Estudio) => e.fechaEstudio ?? e.creadoEn;
  const porFecha = [...estudios].sort((a, b) => +cuando(b) - +cuando(a));
  const deEstudio = (e: Estudio, alt: string) => ({
    id: e.id, estudioId: e.id, src: `/api/estudios/${e.id}/captura`, alt: `${alt} del ${fechaDeEstudio(e)}`,
    visor: `/visor/viewer?StudyInstanceUIDs=${encodeURIComponent(e.studyInstanceUid)}`,
  });
  const planas = [
    ...radiografias.filter((r) => r.mime.startsWith("image/")).map((r) => ({
      fecha: r.creadoEn, im: { id: r.id, src: `/api/imagenes/${r.id}?v=web`, alt: `Radiografía subida el ${fechaCorta(r.creadoEn)}` },
    })),
    ...porFecha.filter((e) => partes(e).length > 0 && partes(e).every((m) => DOS_D.includes(m))).map((e) => ({ fecha: cuando(e), im: deEstudio(e, `Vista previa del estudio ${e.modalidad}`) })),
  ].sort((a, b) => +b.fecha - +a.fecha);
  if (planas.length) return planas.map((p) => p.im);
  const cbct = porFecha.find((e) => partes(e).includes("CT"));
  return cbct ? [{ ...deEstudio(cbct, "Corte axial central del CBCT"), rotulo: "Corte axial central" }] : [];
}

const AVISO = "flex items-center gap-1.5 rounded-md border border-destructive bg-card px-2.5 py-1 text-sm";

export function Avisos({ alertas, texto, noContactar }: { alertas: Alerta[]; texto: string | null; noContactar?: boolean }) {
  if (!alertas.length && !texto && !noContactar) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <AlertasClinicas alertas={alertas} />
      {texto && <p role="alert" className={AVISO}><TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden /><span><strong>Alertas:</strong> {texto}</span></p>}
      {noContactar && <p className={AVISO}><TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden />Marcado como «no contactar»: no se le envían mensajes.</p>}
    </div>
  );
}

function Tarjeta({ titulo, orden, children }: { titulo: string; orden: string; children: React.ReactNode }) {
  return (
    <Card className={`${orden} min-w-0 rounded-2xl`}>
      <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground"><h2>{titulo}</h2></CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">{children}</CardContent>
    </Card>
  );
}

const Dato = ({ k, ancho, icono: Icono, color, children }: { k: string; ancho?: boolean; icono?: LucideIcon; color?: string; children: React.ReactNode }) => (
  <div className={ancho ? "col-span-2 min-w-0" : "min-w-0"}>
    <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">{Icono && <Icono className={`size-3.5 shrink-0 ${color}`} aria-hidden />}{k}</dt>
    <dd className="text-base font-medium break-words">{children}</dd>
  </div>
);

type Props = {
  organizationId: string;
  paciente: {
    id: string; nombre: string; fotoKey: string | null; fechaNacimiento: Date | null; celular: string | null; correo: string | null; direccion: string | null;
    persona: { tipoDocumento: string; numeroDocumento: string };
  };
  edad: number | null;
  doctores: string[];
  /** Solo admin y recepción. */
  saldo?: number;
  /** Solo quien puede editar la ficha. */
  editar?: PacienteForm;
  /** null: el rol no ve imágenes (recepción), así que ni la URL se envía. */
  imagenes: ImagenFicha[] | null;
  superficie?: string;
  /** null: el rol no ve contenido clínico (M5); no se consulta. */
  condiciones: { diente: number; condicion: string }[] | null;
  ultima: "evolucion" | "informe" | null;
  radiologico: boolean;
  ordenes: { id: string; numero: number; creadoEn: Date; estado: keyof typeof ETIQUETA_ESTADO_ORDEN }[];
  /** Citas y actividad: no para el doctor remitente. */
  esDoctor: boolean;
  hoja: EntradaHoja[];
};

/** Resumen siempre visible sobre las pestañas. Una columna en móvil (según `order`), 5/12 y 7/12 desde 1280. */
export async function TableroPaciente({ organizationId: org, paciente: p, edad, doctores, saldo, editar, imagenes, superficie, condiciones, ultima, radiologico, ordenes, esDoctor, hoja }: Props) {
  const [cita, evolucion, informe] = await Promise.all([
    esDoctor ? null : prisma.cita.findFirst({
      where: { organizationId: org, pacienteId: p.id, estado: { in: ["PROGRAMADA", "CONFIRMADA"] }, inicio: { gte: new Date() } },
      orderBy: { inicio: "asc" },
      select: { inicio: true, estado: true, sala: { select: { nombre: true } } },
    }),
    ultima === "evolucion" ? prisma.evolucionClinica.findFirst({
      where: { organizationId: org, pacienteId: p.id },
      orderBy: { folio: "desc" },
      select: { motivoConsulta: true, hallazgos: true, procedimiento: true, firmadaEn: true, firmanteNombre: true, _count: { select: { adendas: true } } },
    }) : null,
    ultima === "informe" ? prisma.informe.findFirst({
      where: { organizationId: org, pacienteId: p.id, estado: "EMITIDO", vigente: true },
      orderBy: { emitidoEn: "desc" },
      select: { id: true, impresion: true, emitidoEn: true, firmanteNombre: true },
    }) : null,
  ]);
  const conOdontograma = condiciones && (!radiologico || condiciones.length > 0);
  // Al doctor remitente no se le listan faltantes: no ve dirección ni nacimiento.
  const faltan = esDoctor ? [] : [!p.fechaNacimiento && "nacimiento", !p.celular && "celular", !p.correo && "correo", !p.direccion && "dirección"].filter(Boolean);
  // Sin imagen ni odontograma (recepción), las órdenes suben a la columna derecha para no dejarla vacía.
  const derechaVacia = !imagenes && !conOdontograma;
  const enlace = "inline-flex min-w-0 items-center gap-1.5 underline-offset-4 hover:underline max-md:min-h-11";

  const tarjetaOrdenes = (
    <Tarjeta titulo={esDoctor ? "Órdenes recientes" : "Órdenes y próxima cita"} orden="order-5">
      {!esDoctor && (cita
        ? <dl><Dato k="Próxima cita">{fechaHoraCompleta(cita.inicio)} · {cita.sala.nombre} · {ETIQUETA_ESTADO_CITA[cita.estado]}</Dato></dl>
        : <p className="text-muted-foreground">Sin próxima cita.</p>)}
      {ordenes.length === 0 ? <p className="text-muted-foreground">Sin órdenes.</p> : (
        <ul className="divide-y">
          {ordenes.slice(0, 3).map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-2 py-1">
              <Link href={`/ordenes/${o.id}`} className={`${enlace} font-medium`}>{numeroOrden(o.numero)}</Link>
              <span className="text-muted-foreground">{fechaCorta(o.creadoEn)}</span>
              <Badge variant={VARIANTE_ESTADO_ORDEN[o.estado]}>{ETIQUETA_ESTADO_ORDEN[o.estado]}</Badge>
            </li>
          ))}
        </ul>
      )}
      <p><IrAPestana tab="ordenes" size="sm" variant="ghost">Ver todas las órdenes</IrAPestana></p>
    </Tarjeta>
  );

  return (
    <div className="flex flex-col gap-4 xl:grid xl:grid-cols-12 xl:items-start">
      <div className="contents xl:col-span-5 xl:flex xl:flex-col xl:gap-4">
        {ultima && (
          <Tarjeta titulo="Última atención" orden="order-2">
            {evolucion ? <>
              <p className="line-clamp-4 text-base font-medium whitespace-pre-line">{evolucion.procedimiento || evolucion.hallazgos || evolucion.motivoConsulta || "Evolución firmada sin resumen."}</p>
              <p className="text-muted-foreground">{fechaHoraCompleta(evolucion.firmadaEn)} · {evolucion.firmanteNombre}</p>
              {evolucion._count.adendas > 0 && <Badge variant="outline">Tiene {evolucion._count.adendas === 1 ? "1 adenda" : `${evolucion._count.adendas} adendas`}</Badge>}
              <p><IrAPestana tab="evolucion" size="sm" variant="outline">Ver evolución</IrAPestana></p>
            </> : informe ? <>
              <p className="line-clamp-4 text-base font-medium whitespace-pre-line">{informe.impresion || "Informe emitido sin impresión."}</p>
              <p className="text-muted-foreground">{fechaCorta(informe.emitidoEn)}{informe.firmanteNombre ? ` · ${informe.firmanteNombre}` : ""}</p>
              <Link href={`/informes/${informe.id}`} className={enlace}>Ver informe</Link>
            </> : <p className="text-muted-foreground">{ultima === "evolucion" ? "Sin evoluciones firmadas." : "Sin informes emitidos."}</p>}
          </Tarjeta>
        )}
        <Tarjeta titulo="Datos del paciente" orden="order-3">
          <div className="irisado flex items-center gap-4 rounded-2xl p-4 shadow-xs">
            <FotoPaciente pacienteId={p.id} nombre={p.nombre} tieneFoto={!!p.fotoKey} editable={false} />
            <div className="min-w-0">
              <p className="text-xl font-semibold break-words">{p.persona.tipoDocumento} {p.persona.numeroDocumento}</p>
              {edad !== null && <p className="text-foreground/80">{edad} años</p>}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {p.fechaNacimiento && <Dato k="Fecha de nacimiento" icono={Cake} color="text-warning">{fechaCorta(p.fechaNacimiento, true)}</Dato>}
            {p.celular && <Dato k="Celular" icono={Phone} color="text-success"><a href={`tel:${p.celular}`} className={enlace}>{p.celular}</a></Dato>}
            {p.correo && <Dato k="Correo" icono={Mail} color="text-info" ancho><a href={`mailto:${p.correo}`} className={`${enlace} max-w-full`}><span className="truncate">{p.correo}</span></a></Dato>}
            {p.direccion && <Dato k="Dirección" icono={MapPin} color="text-violet" ancho>{p.direccion}</Dato>}
            {saldo !== undefined && <Dato k="Saldo pendiente">{cop(saldo)}</Dato>}
          </dl>
          {faltan.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-muted-foreground">Faltan: {faltan.join(", ")}</p>
              {editar && <CompletarDatos paciente={editar} />}
            </div>
          )}
          {doctores.length > 0 && (
            <p className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
              <span>{doctores.length === 1 ? "Doctor remitente:" : "Doctores remitentes:"}</span>
              {doctores.map((d, i) => <Badge key={i} variant="secondary">{d}</Badge>)}
            </p>
          )}
        </Tarjeta>
        {!derechaVacia && tarjetaOrdenes}
      </div>
      <div className="contents xl:col-span-7 xl:flex xl:flex-col xl:gap-4">
        {imagenes && <div className="order-1 min-w-0"><ImagenEstudio imagenes={imagenes} superficie={superficie} /></div>}
        {conOdontograma && (
          <Tarjeta titulo="Odontograma en consulta" orden="order-4">
            <Odontograma pacienteId={p.id} condiciones={condiciones} editable={false} consulta />
          </Tarjeta>
        )}
        {derechaVacia && tarjetaOrdenes}
        {!esDoctor && (
          <Tarjeta titulo="Actividad reciente" orden="order-6">
            <HojaDeVida entradas={ordenarHoja(hoja).slice(0, 4)} compacta />
          </Tarjeta>
        )}
      </div>
    </div>
  );
}

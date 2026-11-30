import { prisma } from "@dent-view/db";
import { CalendarDays, CalendarPlus, CircleUser, FlaskConical, ListChecks, Receipt, Settings2, Stethoscope, Users, UserRound, UserRoundSearch, ChevronRight, ClipboardList, FileText, Inbox, Plus, ScanLine, Tags, Wallet, ChartColumn } from "lucide-react";
import Link from "next/link";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { BarrasLista } from "@/components/comunes/barras-lista";
import { GraficoBarrasDia } from "@/components/comunes/grafico-barras-dia";
import { Delta, TarjetaGrafica } from "@/components/comunes/tarjeta-grafica";
import { fraseVariacion } from "@/components/comunes/variacion";
import { PacienteDialog } from "@/components/pacientes/paciente-dialog";
import { BadgeCita } from "@/components/comunes/estado-badge";
import { AvisoCumplimiento } from "@/components/cumplimiento/aviso-cumplimiento";
import { Kpi } from "@/components/comunes/kpi";
import { AgendaHoy } from "@/components/inicio/agenda-hoy";
import { Accesos, type Acceso } from "@/components/inicio/accesos";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { filtroEstudios } from "@/lib/acceso";
import { cargarCumplimiento } from "@/lib/cumplimiento-servidor";
import { diaBogota, inicioDiaBogota, serieDiaria } from "@/lib/inicio";
import { exigirContexto } from "@/lib/sesion";
import { horaTexto, utcABogota } from "@/lib/agenda";
import { fechaCorta, fechaLarga } from "@/lib/fechas";
import { saldo } from "@/lib/facturacion";
import { ESTADOS_LAB, ETIQUETA_LAB } from "@/lib/laboratorio";
import { puedeAbrir } from "@/lib/menu-perfil";
import { cop } from "@/lib/precios";
import { numeroOrden } from "@/lib/ordenes";
import { GESTION } from "@/lib/roles";
import { moduloHabilitado } from "@/lib/tipo-centro";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";

export const dynamic = "force-dynamic";

const filaOrden = (estado: keyof typeof ESTADOS_ORDEN, n: number) => ({
  nombre: ESTADOS_ORDEN[estado], valor: String(n), n, malo: estado === "CANCELADA",
});

const DIA = 86_400_000;
const ESTADOS_ORDEN = {
  SOLICITADA: "Solicitada", AGENDADA: "Agendada", TOMADA: "Tomada",
  INFORMADA: "Informada", ENTREGADA: "Entregada", CANCELADA: "Cancelada",
} as const;
const ESTADOS_ESTUDIO = { POR_ASIGNAR: "Por asignar", ASIGNADO: "Asignado", PUBLICADO: "Publicado" } as const;

function Lista({ titulo, descripcion, filas, vacio }: {
  titulo: string; descripcion?: string; filas: { nombre: string; valor: string; n?: number; malo?: boolean }[]; vacio: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        {descripcion && <CardDescription>{descripcion}</CardDescription>}
      </CardHeader>
      <CardContent>
        {filas.length === 0 ? (
          <p className="text-sm text-muted-foreground">{vacio}</p>
        ) : filas.every((f) => f.n !== undefined) ? (
          <BarrasLista filas={[...filas].sort((a, b) => b.n! - a.n!).map((f) => ({ ...f, n: f.n! }))} />
        ) : (
          <ul className="divide-y text-sm">
            {filas.map((f) => (
              <li key={f.nombre} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <span className="min-w-0 truncate font-medium">{f.nombre}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">{f.valor}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function OrdenesPorAgendar({ filas, verTodas }: { filas: { id: string; numero: number; creadoEn: Date; paciente: { nombre: string } }[]; verTodas: boolean }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div className="space-y-1.5">
          <CardTitle>Órdenes por agendar</CardTitle>
          <CardDescription>Las más antiguas primero</CardDescription>
        </div>
        {verTodas && <Button asChild size="sm" variant="ghost"><Link href="/ordenes?estado=SOLICITADA">Ver todas <ChevronRight /></Link></Button>}
      </CardHeader>
      <CardContent>
        {filas.length === 0 ? (
          <EstadoVacio icono={ClipboardList} titulo="Nada por agendar" descripcion="Las órdenes nuevas aparecen aquí hasta que tengan cita." className="py-6" />
        ) : (
          <ul className="divide-y">
            {filas.map((o) => (
              <li key={o.id}>
                <Link href={`/ordenes/${o.id}`} className="flex min-h-11 items-center gap-3 rounded-md py-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring">
                  <span className="w-12 shrink-0 font-medium tabular-nums">{numeroOrden(o.numero)}</span>
                  <span className="min-w-0 flex-1 truncate capitalize">{o.paciente.nombre.toLowerCase()}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{fechaCorta(o.creadoEn)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default async function Inicio() {
  const ctx = await exigirContexto();
  const ahora = new Date();
  const hoy = inicioDiaBogota(diaBogota(ahora));
  const mes = inicioDiaBogota(`${diaBogota(ahora).slice(0, 7)}-01`);
  const org = ctx.organizationId;
  const tipo = await tipoDeCentro(org);
  // Solo el admin ve (y paga la consulta de) las obligaciones por vencer.
  const cumplimiento = ctx.rol === "admin_tenant" ? await cargarCumplimiento(org) : null;
  const abre = (href: string) => puedeAbrir(ctx.rol, tipo, href);
  const accesos = (xs: [string, string, Acceso["icon"]][]): Acceso[] => xs.filter(([href]) => abre(href)).map(([href, label, icon]) => ({ href, label, icon }));
  const manana = new Date(hoy.getTime() + DIA);
  const gestion = (GESTION as readonly string[]).includes(ctx.rol);

  if (ctx.rol === "doctor_remitente") {
    const [ordenes, estudios] = await Promise.all([
      prisma.orden.groupBy({
        by: ["estado"],
        where: { organizationId: ctx.organizationId, doctorRemitenteId: ctx.usuario.id },
        _count: true,
      }),
      prisma.estudio.groupBy({
        by: ["estado"],
        where: filtroEstudios(ctx.organizationId, ctx.usuario.id, ctx.rol),
        _count: true,
      }),
    ]);
    const filasOrdenes = ordenes.map((o) => filaOrden(o.estado, o._count));
    const filasEstudios = estudios.map((e) => ({ nombre: ESTADOS_ESTUDIO[e.estado], valor: String(e._count), n: e._count }));
    return (
      <div className="space-y-6">
        <EncabezadoPagina
          titulo={saludo(ctx.usuario.name, ahora)}
          descripcion={`${fechaLarga(ahora)}. El avance de tus órdenes y estudios.`}
          acciones={<>
            {abre("/estudios") && <Button asChild variant="outline"><Link href="/estudios"><ScanLine /> Mis estudios</Link></Button>}
            <Button asChild><Link href="/ordenes/nueva"><Plus /> Nueva orden</Link></Button>
          </>}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <Lista titulo="Mis órdenes por estado" filas={filasOrdenes} vacio="Aún no has creado órdenes." />
          <Lista titulo="Mis estudios por estado" filas={filasEstudios} vacio="Aún no tienes estudios." />
        </div>
      </div>
    );
  }

  const radiologico = tipo === "CENTRO_RADIOLOGICO";

  if (tipo === "LABORATORIO_DENTAL") {
    const [porEstado, recientes] = await Promise.all([
      prisma.casoLaboratorio.groupBy({ by: ["estado"], where: { organizationId: org }, _count: true }),
      prisma.casoLaboratorio.findMany({
        where: { organizationId: org },
        select: { id: true, estado: true, creadoEn: true, paciente: { select: { nombre: true } } },
        orderBy: { creadoEn: "desc" },
        take: 6,
      }),
    ]);
    const cuenta = new Map(porEstado.map((e) => [e.estado, e._count]));
    return (
      <div className="space-y-8">
        <EncabezadoPagina titulo={saludo(ctx.usuario.name, ahora)} descripcion={`${fechaLarga(ahora)}. Tus trabajos por estado.`} acciones={abre("/laboratorio") && <Button asChild><Link href="/laboratorio">Ver trabajos</Link></Button>} />
        {cumplimiento && <AvisoCumplimiento items={cumplimiento} />}
        <section aria-label="Trabajos por estado" className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {ESTADOS_LAB.map((e) => (
            <Kpi key={e} titulo={ETIQUETA_LAB[e]} valor={cuenta.get(e) ?? 0} href={abre("/laboratorio") ? `/laboratorio?estado=${e}` : undefined} icono={FlaskConical} />
          ))}
        </section>
        <div className="grid gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader><CardTitle>Trabajos recientes</CardTitle></CardHeader>
            <CardContent>
              {recientes.length === 0 ? (
                <EstadoVacio icono={FlaskConical} titulo="Aún no hay trabajos" descripcion="Los trabajos nuevos aparecen aquí." className="py-6" />
              ) : (
                <ul className="divide-y text-sm">
                  {recientes.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0 truncate font-medium capitalize">{c.paciente.nombre.toLowerCase()}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{ETIQUETA_LAB[c.estado]} · {fechaCorta(c.creadoEn)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <div className="lg:col-span-2">
            <Accesos titulo="Accesos" accesos={accesos([["/ordenes", "Órdenes", ClipboardList], ["/pacientes", "Pacientes", UserRound], ["/doctores", "Odontólogos clientes", Stethoscope], ["/facturacion", "Facturación", Receipt], ["/cartera", "Cartera", Wallet]])} />
          </div>
        </div>
      </div>
    );
  }

  const [recepcionCitas, recepcionOrdenes, recepcionFacturas] = ctx.rol === "recepcion" ? await Promise.all([
    prisma.cita.findMany({
      where: { organizationId: org, inicio: { gte: hoy, lt: manana }, estado: { not: "CANCELADA" } },
      select: { id: true, inicio: true, estado: true, sala: { select: { nombre: true } }, paciente: { select: { id: true, nombre: true } } },
      orderBy: { inicio: "asc" },
    }),
    prisma.orden.findMany({
      where: { organizationId: org, estado: "SOLICITADA" },
      select: { id: true, numero: true, creadoEn: true, paciente: { select: { nombre: true } } },
      orderBy: { creadoEn: "asc" },
      take: 6,
    }),
    // M5: solo importes; nada de notas ni conceptos de la factura.
    prisma.factura.findMany({
      where: { organizationId: org, estado: "ABIERTA", fecha: { gte: hoy } },
      select: { total: true, pagos: { where: { anuladoEn: null }, select: { valor: true } } },
    }),
  ]) : [null, null, null];

  if (recepcionCitas && recepcionOrdenes && recepcionFacturas) {
    const porCobrar = recepcionFacturas.map((f) => saldo(f.total, f.pagos)).filter((v) => v > 0);
    const llegadas = recepcionCitas.filter((c) => ["PROGRAMADA", "CONFIRMADA"].includes(c.estado)).length;
    return (
      <div className="space-y-8">
        <EncabezadoPagina
          titulo={saludo(ctx.usuario.name, ahora)}
          descripcion={`${fechaLarga(ahora)}. Llegadas, órdenes y cobros de hoy.`}
          acciones={<>
            <PacienteDialog />
            {abre("/agenda") && <Button asChild variant="outline"><Link href="/agenda?nueva=1"><CalendarPlus /> Nueva cita</Link></Button>}
            <Button asChild><Link href="/ordenes/nueva"><Plus /> Nueva orden</Link></Button>
          </>}
        />
        <section aria-label="Resumen de hoy" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <Kpi titulo="Citas de hoy" valor={recepcionCitas.length} nota={recepcionCitas.length ? `${llegadas} por llegar` : "Sin citas"} href={abre("/agenda") ? "/agenda" : undefined} icono={CalendarDays} />
          <Kpi titulo="Órdenes por agendar" valor={recepcionOrdenes.length} nota={recepcionOrdenes.length ? "Más antiguas primero" : "Nada por agendar"} href={abre("/ordenes") ? "/ordenes?estado=SOLICITADA" : undefined} icono={ClipboardList} />
          <Kpi titulo="Por cobrar hoy" valor={cop(porCobrar.reduce((t, v) => t + v, 0))} nota={`${porCobrar.length} ${porCobrar.length === 1 ? "cuenta" : "cuentas"} con saldo`} href={abre("/cartera") ? "/cartera" : abre("/facturacion") ? "/facturacion" : undefined} icono={Receipt} className="col-span-2 lg:col-span-1" />
        </section>
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="min-w-0 lg:col-span-3">
            <AgendaHoy titulo="Agenda de hoy" citas={recepcionCitas} llegada enlacePaciente={abre("/pacientes")} hrefAgenda={abre("/agenda") ? "/agenda" : undefined} />
          </div>
          <OrdenesPorAgendar filas={recepcionOrdenes} verTodas={abre("/ordenes")} />
        </div>
      </div>
    );
  }

  if (ctx.rol === "especialista") {
    const yo = ctx.usuario.id;
    const [citas, borradores, porAsignar] = await Promise.all([
      prisma.cita.findMany({
        where: { organizationId: org, inicio: { gte: hoy, lt: manana }, estado: { not: "CANCELADA" }, OR: [{ profesionalId: yo }, { profesionalId: null }] },
        select: { id: true, inicio: true, estado: true, sala: { select: { nombre: true } }, paciente: { select: { id: true, nombre: true } } },
        orderBy: { inicio: "asc" },
      }),
      abre("/informes") ? prisma.informe.count({ where: { organizationId: org, estado: "BORRADOR", vigente: true, OR: [{ creadoPorId: yo }, { firmanteId: yo }] } }) : 0,
      abre("/estudios") ? prisma.estudio.count({ where: { organizationId: org, estado: "POR_ASIGNAR" } }) : 0,
    ]);
    const siguiente = citas.find((c) => !["ATENDIDA", "NO_ASISTIO"].includes(c.estado));
    const evolucion = siguiente?.paciente && abre("/pacientes") && tipo !== "CENTRO_RADIOLOGICO" && moduloHabilitado(tipo, "evolucion")
      ? [[`/pacientes/${siguiente.paciente.id}?tab=evolucion`, "Evolución del siguiente paciente", FileText] as [string, string, Acceso["icon"]]]
      : [];
    return (
      <div className="space-y-8">
        <EncabezadoPagina titulo={saludo(ctx.usuario.name, ahora)} descripcion={`${fechaLarga(ahora)}. Tu día de un vistazo.`} />
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="min-w-0 lg:col-span-3">
            <AgendaHoy titulo="Tu agenda de hoy" citas={citas} destacada={siguiente?.id} enlacePaciente={abre("/pacientes")} hrefAgenda={abre("/agenda") ? "/agenda" : undefined} />
          </div>
          <div className="min-w-0 space-y-4 lg:col-span-2">
            <Accesos titulo="Accesos" accesos={[
              ...accesos([["/pacientes", "Pacientes", UserRound], ["/planes", "Planes de tratamiento", ListChecks]]),
              ...evolucion.filter(([h]) => h).map(([href, label, icon]) => ({ href, label, icon })),
              { href: "/perfil", label: "Mi perfil", icon: CircleUser },
            ]} />
            <section aria-label="Pendientes" className="grid grid-cols-2 gap-4">
              {abre("/informes") && <Kpi titulo="Informes en borrador" valor={borradores} nota={borradores ? "Por firmar" : "Nada pendiente"} href="/informes" icono={FileText} />}
              {abre("/estudios") && <Kpi titulo="Estudios por asignar" valor={porAsignar} nota={porAsignar ? "Sin paciente o doctor" : "Todo al día"} href="/estudios?tab=por-asignar" icono={Inbox} />}
            </section>
          </div>
        </div>
      </div>
    );
  }

  const [estudiosHoy, estudiosMes, porAsignar, ordenes, citasHoy, recientes, topMes, ultimos, doctores, porAgendar, borradores, pacientes] = await Promise.all([
    prisma.estudio.count({ where: { organizationId: org, creadoEn: { gte: hoy } } }),
    prisma.estudio.count({ where: { organizationId: org, creadoEn: { gte: mes } } }),
    prisma.estudio.count({ where: { organizationId: org, estado: "POR_ASIGNAR" } }),
    prisma.orden.groupBy({ by: ["estado"], where: { organizationId: org }, _count: true }),
    prisma.cita.findMany({
      where: { organizationId: org, inicio: { gte: hoy, lt: manana }, estado: { not: "CANCELADA" } },
      select: { id: true, inicio: true, estado: true, sala: { select: { nombre: true } }, paciente: { select: { id: true, nombre: true } } },
      orderBy: { inicio: "asc" },
    }),
    prisma.estudio.findMany({
      where: { organizationId: org, creadoEn: { gte: new Date(ahora.getTime() - 31 * DIA) } },
      select: { creadoEn: true },
    }),
    prisma.estudio.groupBy({
      by: ["doctorRemitenteId"],
      where: { organizationId: org, creadoEn: { gte: mes }, doctorRemitenteId: { not: null } },
      _count: true,
      orderBy: { _count: { doctorRemitenteId: "desc" } },
      take: 5,
    }),
    prisma.estudio.groupBy({
      by: ["doctorRemitenteId"],
      where: { organizationId: org, doctorRemitenteId: { not: null } },
      _max: { creadoEn: true },
    }),
    prisma.member.findMany({ where: { organizationId: org, role: "doctor_remitente" }, include: { user: true } }),
    prisma.orden.findMany({
      where: { organizationId: org, estado: "SOLICITADA" },
      select: { id: true, numero: true, creadoEn: true, paciente: { select: { nombre: true } } },
      orderBy: { creadoEn: "asc" },
      take: 6,
    }),
    prisma.informe.count({ where: { organizationId: org, estado: "BORRADOR", vigente: true } }),
    prisma.pacienteTenant.count({ where: { organizationId: org } }),
  ]);
  const [pagosMes, abiertas] = await Promise.all([
    prisma.pago.aggregate({ _sum: { valor: true }, where: { anuladoEn: null, fecha: { gte: mes }, factura: { organizationId: org } } }),
    prisma.factura.findMany({ where: { organizationId: org, estado: "ABIERTA" }, select: { total: true, pagos: { where: { anuladoEn: null }, select: { valor: true } } } }),
  ]);
  const ingresosMes = pagosMes._sum.valor ?? 0;
  const cartera = abiertas.reduce((t, f) => t + Math.max(0, saldo(f.total, f.pagos)), 0);
  const solicitadas = ordenes.find((o) => o.estado === "SOLICITADA")?._count ?? 0;
  const pendientesCitas = citasHoy.filter((c) => !["ATENDIDA", "NO_ASISTIO"].includes(c.estado)).length;
  const serie = serieDiaria(recientes.map((r) => r.creadoEn), 30, ahora);
  const suma = (xs: { total: number }[]) => xs.reduce((t, x) => t + x.total, 0);
  const semana = suma(serie.slice(-7));
  const anterior = suma(serie.slice(-14, -7));

  const nombres = new Map(doctores.map((d) => [d.userId, d.user.name]));
  const filasTop = topMes.flatMap((t) =>
    t.doctorRemitenteId ? [{ nombre: nombres.get(t.doctorRemitenteId) ?? "Doctor", valor: `${t._count} estudios` }] : [],
  );
  const ultimo = new Map(ultimos.map((u) => [u.doctorRemitenteId, u._max.creadoEn]));
  const limite = ahora.getTime() - 60 * DIA;
  const inactivos = doctores.flatMap((d) => {
    const ult = ultimo.get(d.userId) ?? null;
    // Sin estudios: cuenta desde que se unió al centro.
    const desde = ult ?? d.createdAt;
    return desde.getTime() < limite
      ? [{ nombre: d.user.name, valor: ult ? `último: ${fechaCorta(ult)}` : "sin estudios" }]
      : [];
  });

  return (
    <div className="space-y-8">
      <EncabezadoPagina
        titulo={saludo(ctx.usuario.name, ahora)}
        descripcion={`${fechaLarga(ahora)}. Lo que tu centro tiene para hoy.`}
        acciones={gestion && <>
          <PacienteDialog />
          {abre("/agenda") && <Button asChild variant="outline"><Link href="/agenda?nueva=1"><CalendarPlus /> Nueva cita</Link></Button>}
          <Button asChild><Link href="/ordenes/nueva"><Plus /> Nueva orden</Link></Button>
        </>}
      />
      {cumplimiento && <AvisoCumplimiento items={cumplimiento} />}

      <section aria-label="Pendientes de hoy" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Kpi titulo="Citas de hoy" valor={citasHoy.length} nota={citasHoy.length ? `${pendientesCitas} por atender` : "Ver agenda"} href="/agenda" icono={CalendarDays} tono="info" />
        {radiologico ? (
          <Kpi titulo="Doctores en riesgo" valor={inactivos.length} nota={inactivos.length ? "Más de 60 días sin remitir" : "Todos activos"} href="/seguimiento-doctores" icono={UserRoundSearch} tono={inactivos.length ? "warning" : "primary"} />
        ) : (
          <Kpi titulo="Pacientes" valor={pacientes} nota={solicitadas ? `${solicitadas} órdenes por agendar` : "Ver pacientes"} href="/pacientes" icono={UserRound} />
        )}
        <Kpi titulo="Estudios por asignar" valor={porAsignar} nota={porAsignar ? "Sin paciente o doctor" : "Todo al día"} href="/estudios?tab=por-asignar" icono={Inbox} tono="violet" />
        <Kpi titulo="Informes en borrador" valor={borradores} nota={borradores ? "Por firmar" : "Nada pendiente"} href="/informes" icono={FileText} tono="success" />
        <Kpi titulo="Ingresos del mes" valor={cop(ingresosMes)} nota="Pagos recibidos" href={abre("/facturacion") ? "/facturacion" : undefined} icono={Receipt} />
        {abre("/cartera") && <Kpi titulo="Cartera" valor={cop(cartera)} nota="Saldo por cobrar" href="/cartera" icono={Wallet} />}
      </section>

      <Accesos titulo="Gestión" accesos={accesos([["/usuarios", "Usuarios del centro", Users], ["/catalogo", "Catálogo y precios", Tags], ["/ajustes", "Salas y ajustes", Settings2], ["/reportes", "Reportes", ChartColumn]])} />

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div className="space-y-1.5">
              <CardTitle>Agenda de hoy</CardTitle>
              <CardDescription>{citasHoy.length ? `${citasHoy.length} ${citasHoy.length === 1 ? "cita" : "citas"} en todas las salas` : "Sin citas programadas"}</CardDescription>
            </div>
            <Button asChild size="sm" variant="ghost"><Link href="/agenda">Abrir agenda <ChevronRight /></Link></Button>
          </CardHeader>
          <CardContent>
            {citasHoy.length === 0 ? (
              <EstadoVacio icono={CalendarDays} titulo="No hay citas para hoy" descripcion="Agenda las órdenes solicitadas desde la agenda o desde cada orden." className="py-6" />
            ) : (
              <ol className="divide-y">
                {citasHoy.slice(0, 8).map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="w-12 shrink-0 font-medium tabular-nums">{horaTexto(utcABogota(c.inicio).minutos)}</span>
                    <span className="min-w-0 flex-1">
                      {c.paciente ? (
                        <Link href={`/pacientes/${c.paciente.id}`} className="block truncate py-3 font-medium capitalize underline-offset-4 hover:underline">{c.paciente.nombre.toLowerCase()}</Link>
                      ) : <span className="block truncate text-muted-foreground">Sin paciente</span>}
                      <span className="block truncate text-xs text-muted-foreground">{c.sala.nombre}</span>
                    </span>
                    <BadgeCita estado={c.estado} />
                  </li>
                ))}
              </ol>
            )}
            {citasHoy.length > 8 && <p className="pt-2 text-xs text-muted-foreground">Y {citasHoy.length - 8} más en la agenda.</p>}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div className="space-y-1.5">
              <CardTitle>Órdenes por agendar</CardTitle>
              <CardDescription>Las más antiguas primero</CardDescription>
            </div>
            <Button asChild size="sm" variant="ghost"><Link href="/ordenes?estado=SOLICITADA">Ver todas <ChevronRight /></Link></Button>
          </CardHeader>
          <CardContent>
            {porAgendar.length === 0 ? (
              <EstadoVacio icono={ClipboardList} titulo="Nada por agendar" descripcion="Las órdenes nuevas aparecen aquí hasta que tengan cita." className="py-6" />
            ) : (
              <ul className="divide-y">
                {porAgendar.map((o) => (
                  <li key={o.id}>
                    <Link href={`/ordenes/${o.id}`} className="flex min-h-11 items-center gap-3 rounded-md py-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring">
                      <span className="w-12 shrink-0 font-medium tabular-nums">{numeroOrden(o.numero)}</span>
                      <span className="min-w-0 flex-1 truncate capitalize">{o.paciente.nombre.toLowerCase()}</span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{fechaCorta(o.creadoEn)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="titulo-actividad" className="space-y-4">
        <h2 id="titulo-actividad" className="text-lg font-semibold tracking-tight">Actividad del centro</h2>
        <TarjetaGrafica
          titulo={semana === 0 && anterior === 0 ? "No se han tomado estudios en las últimas dos semanas" : `En los últimos 7 días llegaron ${semana} ${semana === 1 ? "estudio" : "estudios"}${anterior || semana ? `: ${fraseVariacion(semana, anterior, "", "la semana anterior")}` : ""}`}
          subtitulo={`Estudios por día, últimos 30 días · ${estudiosHoy} hoy · ${estudiosMes} este mes`}
          cifra={semana}
          delta={<Delta actual={semana} anterior={anterior} etiqueta="vs. los 7 días anteriores" />}
          vacio={recientes.length === 0 ? "Aún no hay estudios en este período. Los estudios llegan solos desde los equipos del centro." : undefined}
          comoSeCalcula="estudios recibidos cada día (hora de Bogotá). La comparación pone los últimos 7 días junto a los 7 anteriores; se rotula el día más alto."
          tabla={{ columnas: ["Día", "Estudios"], filas: serie.filter((x) => x.total).map((x) => [x.dia, x.total]) }}
        >
          <GraficoBarrasDia datos={serie.map((x) => ({ dia: x.dia, valor: x.total }))} />
        </TarjetaGrafica>

        <div className="grid gap-4 lg:grid-cols-3">
          <Lista
            titulo="Órdenes por estado"
            filas={ordenes.map((o) => filaOrden(o.estado, o._count))}
            vacio="Aún no hay órdenes."
          />
          {radiologico && <>
            <Lista titulo="Top doctores del mes" descripcion="Por estudios remitidos" filas={filasTop} vacio="Sin estudios remitidos este mes." />
            <Lista titulo="Doctores inactivos" descripcion="Más de 60 días sin remitir" filas={inactivos} vacio="Ningún doctor inactivo." />
          </>}
        </div>
      </section>
    </div>
  );
}

/** "Buenos días, Ana": saludo según la hora de Bogotá y solo el primer nombre. */
function saludo(nombre: string, ahora: Date) {
  const hora = Math.floor(utcABogota(ahora).minutos / 60);
  const momento = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
  // Si el nombre empieza con un título ("Dr. Pepito") se conserva con la persona: "Dr. Pepito", no "Dr.".
  const partes = nombre.trim().split(/\s+/);
  const titulo = /^(dr|dra|ing|lic|mg|esp)\.?$/i.test(partes[0] ?? "") && partes[1];
  return `${momento}, ${titulo ? `${partes[0]} ${partes[1]}` : partes[0]}`;
}

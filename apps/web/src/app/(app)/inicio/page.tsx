import { prisma } from "@dent-view/db";
import { CalendarDays, CircleUser, Eye, FlaskConical, ListChecks, Receipt, Settings2, Stethoscope, Users, UserRound, UserRoundSearch, ClipboardList, FileText, Inbox, ScanLine, Tags, Wallet, ChartColumn } from "lucide-react";
import Link from "next/link";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { BarrasLista } from "@/components/comunes/barras-lista";
import { GraficoBarrasDia } from "@/components/comunes/grafico-barras-dia";
import { Delta, TarjetaGrafica } from "@/components/comunes/tarjeta-grafica";
import { fraseVariacion } from "@/components/comunes/variacion";
import { AccionesMovil } from "@/components/comunes/acciones-rapidas";
import { AvisoCumplimiento } from "@/components/cumplimiento/aviso-cumplimiento";
import { Kpi } from "@/components/comunes/kpi";
import { Accesos, type Acceso } from "@/components/inicio/accesos";
import { TableroHoy, type CitaTablero } from "@/components/inicio/tablero-hoy";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { filtroEstudiosConCompartidos } from "@/lib/resultados";
import { cargarCumplimiento } from "@/lib/cumplimiento-servidor";
import { diaBogota, inicioDiaBogota, serieDiaria } from "@/lib/inicio";
import { exigirContexto } from "@/lib/sesion";
import { horaTexto, utcABogota } from "@/lib/agenda";
import { fechaCorta, fechaDeEstudio, fechaLarga } from "@/lib/fechas";
import { saldo } from "@/lib/facturacion";
import { ESTADOS_LAB, ETIQUETA_LAB } from "@/lib/laboratorio";
import { puedeAbrir } from "@/lib/menu-perfil";
import { cop } from "@/lib/precios";
import { ETIQUETA_ESTADO_ORDEN, numeroOrden, filtroPorAgendar } from "@/lib/ordenes";
import { GESTION } from "@/lib/roles";
import { moduloHabilitado } from "@/lib/tipo-centro";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";

export const dynamic = "force-dynamic";

const filaOrden = (estado: keyof typeof ETIQUETA_ESTADO_ORDEN, n: number) => ({
  nombre: ETIQUETA_ESTADO_ORDEN[estado], valor: String(n), n, malo: estado === "CANCELADA",
});

const DIA = 86_400_000;
const ESTADOS_ESTUDIO = { POR_ASIGNAR: "Sin paciente", ASIGNADO: "Asignado", PUBLICADO: "Listo para entregar" } as const;

function Lista({ titulo, descripcion, filas, vacio }: {
  titulo: string; descripcion?: string; filas: { nombre: string; valor: string; n?: number; malo?: boolean; href?: string }[]; vacio: string;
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

/** La cita que sigue: la primera del día que aún no se cierra. */
const siguienteDe = (citas: { id: string; estado: string; paciente: unknown }[]) => citas.find((c) => c.paciente && !["ATENDIDA", "NO_ASISTIO"].includes(c.estado))?.id;
const aTablero = (c: { id: string; inicio: Date; estado: string; profesionalId?: string | null; sala: { nombre: string }; paciente: { id: string; nombre: string } | null }): CitaTablero => ({
  id: c.id, hora: horaTexto(utcABogota(c.inicio).minutos), estado: c.estado, sala: c.sala.nombre, paciente: c.paciente, sinProfesional: c.profesionalId === null,
});
const filaPorAgendar = (o: { id: string; numero: number; creadoEn: Date; paciente: { nombre: string } }) =>
  ({ id: o.id, href: `/ordenes/${o.id}`, numero: `Orden ${numeroOrden(o.numero)}`, nombre: o.paciente.nombre, detalle: fechaCorta(o.creadoEn) });
/** Cuentas con saldo, la mayor primero. M5: solo importes; nada de notas ni conceptos de la factura. */
function porCobrarDe(facturas: { id: string; numero: number; total: number; paciente: { nombre: string } | null; pagos: { valor: number }[] }[]) {
  const conSaldo = facturas.map((f) => ({ ...f, saldo: saldo(f.total, f.pagos) })).filter((f) => f.saldo > 0).sort((x, y) => y.saldo - x.saldo);
  return {
    total: conSaldo.length, suma: conSaldo.reduce((t, f) => t + f.saldo, 0),
    filas: conSaldo.slice(0, 6).map((f) => ({ id: f.id, href: `/facturacion/${f.id}`, numero: `Cuenta n.º ${f.numero}`, nombre: f.paciente?.nombre ?? "Sin paciente", detalle: cop(f.saldo) })),
  };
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
  const sinAgendar = filtroPorAgendar(org);

  if (ctx.rol === "doctor_remitente") {
    const misEstudios = await filtroEstudiosConCompartidos(org, ctx.usuario, ctx.rol); // el mismo que /estudios
    const [publicados, ordenes, estudios] = await Promise.all([
      abre("/estudios") ? prisma.estudio.findMany({
        where: { ...misEstudios, estado: "PUBLICADO" },
        select: { id: true, studyInstanceUid: true, modalidad: true, descripcion: true, fechaEstudio: true, creadoEn: true, paciente: { select: { nombre: true } } },
        orderBy: { creadoEn: "desc" },
        take: 5,
      }) : null,
      prisma.orden.groupBy({
        by: ["estado"],
        where: { organizationId: ctx.organizationId, doctorRemitenteId: ctx.usuario.id },
        _count: true,
      }),
      prisma.estudio.groupBy({
        by: ["estado"],
        where: misEstudios,
        _count: true,
      }),
    ]);
    const filasOrdenes = ordenes.map((o) => ({ ...filaOrden(o.estado, o._count), href: abre("/ordenes") ? `/ordenes?estado=${o.estado}` : undefined }));
    const filasEstudios = estudios.map((e) => ({ nombre: ESTADOS_ESTUDIO[e.estado], valor: String(e._count), n: e._count, href: abre("/estudios") ? `/estudios?estado=${e.estado}` : undefined }));
    return (
      <div className="space-y-6">
        <EncabezadoPagina
          titulo={saludo(ctx.usuario.name, ahora)}
          descripcion={`${fechaLarga(ahora)}. El avance de tus órdenes y estudios.`}
          acciones={<>
            {abre("/estudios") && <Button asChild variant="outline"><Link href="/estudios"><ScanLine /> Mis estudios</Link></Button>}
            <AccionesMovil rol={ctx.rol} tipo={tipo} />
          </>}
        />
        {publicados && (
          <section aria-labelledby="titulo-publicados" className="rounded-3xl bg-card p-4 shadow-xs sm:p-5">
            <h2 id="titulo-publicados" className="mb-3 text-lg font-semibold tracking-tight">Tus estudios listos</h2>
            {publicados.length === 0 ? (
              <EstadoVacio icono={ScanLine} titulo="Aún no tienes estudios listos" className="py-6" />
            ) : (
              <ul className="divide-y">
                {publicados.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium capitalize">{e.paciente?.nombre.toLowerCase() ?? "Sin paciente"}</span>
                      <span className="block truncate text-xs text-muted-foreground">{[e.modalidad, e.descripcion, fechaDeEstudio(e)].filter(Boolean).join(" · ")}</span>
                    </span>
                    <Button asChild size="sm" variant="outline">
                      <a href={`/visor/viewer?StudyInstanceUIDs=${encodeURIComponent(e.studyInstanceUid)}`} target="_blank" rel="noopener"><Eye /> Abrir visor</a>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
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

  const [recepcionCitas, recepcionOrdenes, recepcionFacturas, recepcionPorAgendar] = ctx.rol === "recepcion" ? await Promise.all([
    prisma.cita.findMany({
      where: { organizationId: org, inicio: { gte: hoy, lt: manana }, estado: { not: "CANCELADA" } },
      select: { id: true, inicio: true, estado: true, sala: { select: { nombre: true } }, paciente: { select: { id: true, nombre: true } } },
      orderBy: { inicio: "asc" },
    }),
    prisma.orden.findMany({
      where: sinAgendar,
      select: { id: true, numero: true, creadoEn: true, paciente: { select: { nombre: true } } },
      orderBy: { creadoEn: "asc" },
      take: 6,
    }),
    // M5: solo importes; nada de notas ni conceptos de la factura.
    prisma.factura.findMany({
      where: { organizationId: org, estado: "ABIERTA", fecha: { gte: hoy } },
      select: { id: true, numero: true, total: true, paciente: { select: { nombre: true } }, pagos: { where: { anuladoEn: null }, select: { valor: true } } },
    }),
    prisma.orden.count({ where: sinAgendar }),
  ]) : [null, null, null, 0];

  if (recepcionCitas && recepcionOrdenes && recepcionFacturas) {
    const cobros = porCobrarDe(recepcionFacturas);
    const llegadas = recepcionCitas.filter((c) => ["PROGRAMADA", "CONFIRMADA"].includes(c.estado)).length;
    return (
      <div className="space-y-6">
        <EncabezadoPagina titulo={saludo(ctx.usuario.name, ahora)} descripcion={`${fechaLarga(ahora)}. Llegadas, órdenes y cobros de hoy.`} acciones={<AccionesMovil rol={ctx.rol} tipo={tipo} />} />
        <TableroHoy
          titulo="Agenda de hoy" citas={recepcionCitas.map(aTablero)} siguienteId={siguienteDe(recepcionCitas)} llegada ficha={abre("/pacientes")} hrefAgenda={abre("/agenda") ? "/agenda" : undefined}
          ordenes={{ filas: recepcionOrdenes.map(filaPorAgendar), total: recepcionPorAgendar, href: abre("/ordenes") ? "/ordenes?estado=POR_AGENDAR" : undefined }}
          cobros={abre("/facturacion") ? { ...cobros, href: "/facturacion" } : undefined}
        >
          <section aria-label="Resumen de hoy" className="grid grid-cols-2 gap-4 xl:grid-cols-3">
            <Kpi titulo="Citas de hoy" valor={recepcionCitas.length} nota={recepcionCitas.length ? `${llegadas} por llegar` : "Sin citas"} icono={CalendarDays} />
            <Kpi titulo="Órdenes por agendar" valor={recepcionPorAgendar} nota={recepcionPorAgendar ? "Más antiguas primero" : "Nada por agendar"} icono={ClipboardList} tono="violet" />
            <Kpi titulo="Por cobrar hoy" valor={cop(cobros.suma)} nota={`${cobros.total} ${cobros.total === 1 ? "cuenta" : "cuentas"} con saldo`} href={abre("/cartera") ? "/cartera" : undefined} icono={Receipt} tono="success" className="max-xl:col-span-2" />
          </section>
        </TableroHoy>
      </div>
    );
  }

  if (ctx.rol === "especialista") {
    const yo = ctx.usuario.id;
    const [citas, borradores, porAsignar] = await Promise.all([
      prisma.cita.findMany({
        where: { organizationId: org, inicio: { gte: hoy, lt: manana }, estado: { not: "CANCELADA" }, OR: [{ profesionalId: yo }, { profesionalId: null }] },
        select: { id: true, inicio: true, estado: true, profesionalId: true, sala: { select: { nombre: true } }, paciente: { select: { id: true, nombre: true } } },
        orderBy: { inicio: "asc" },
      }),
      abre("/informes") ? prisma.informe.count({ where: { organizationId: org, estado: "BORRADOR", vigente: true, OR: [{ creadoPorId: yo }, { firmanteId: yo }] } }) : 0,
      abre("/estudios") ? prisma.estudio.count({ where: { organizationId: org, estado: "POR_ASIGNAR" } }) : 0,
    ]);
    const evoluciona = tipo !== "CENTRO_RADIOLOGICO" && moduloHabilitado(tipo, "evolucion");
    return (
      <div className="space-y-6">
        <EncabezadoPagina titulo={saludo(ctx.usuario.name, ahora)} descripcion={`${fechaLarga(ahora)}. Tu día de un vistazo.`} acciones={<AccionesMovil rol={ctx.rol} tipo={tipo} />} />
        <TableroHoy titulo="Tu agenda de hoy" citas={citas.map(aTablero)} siguienteId={siguienteDe(citas)} ficha={abre("/pacientes")} evolucion={evoluciona} hrefAgenda={abre("/agenda") ? "/agenda" : undefined}>
          <section aria-label="Pendientes" className="grid grid-cols-2 gap-4">
            {abre("/informes") && <Kpi titulo="Informes en borrador" valor={borradores} nota={borradores ? "Por firmar" : "Nada pendiente"} href="/informes?estado=BORRADOR&mios=1" icono={FileText} tono="success" />}
            {abre("/estudios") && <Kpi titulo="Estudios sin paciente" valor={porAsignar} nota={porAsignar ? "Falta asignarlos" : "Todo al día"} href="/estudios?tab=por-asignar" icono={Inbox} tono="violet" />}
          </section>
          <Accesos titulo="Accesos" accesos={[
            ...accesos([["/pacientes", "Pacientes", UserRound], ["/planes", "Planes de tratamiento", ListChecks]]),
            { href: "/perfil", label: "Mi perfil", icon: CircleUser },
          ]} />
        </TableroHoy>
      </div>
    );
  }

  const [estudiosHoy, estudiosMes, porAsignar, ordenes, citasHoy, recientes, topMes, ultimos, doctores, porAgendar, totalPorAgendar, borradores, pacientes] = await Promise.all([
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
      where: sinAgendar,
      select: { id: true, numero: true, creadoEn: true, paciente: { select: { nombre: true } } },
      orderBy: { creadoEn: "asc" },
      take: 6,
    }),
    prisma.orden.count({ where: sinAgendar }),
    prisma.informe.count({ where: { organizationId: org, estado: "BORRADOR", vigente: true } }),
    prisma.pacienteTenant.count({ where: { organizationId: org } }),
  ]);
  const [pagosMes, abiertas] = await Promise.all([
    prisma.pago.aggregate({ _sum: { valor: true }, where: { anuladoEn: null, fecha: { gte: mes }, factura: { organizationId: org } } }),
    prisma.factura.findMany({ where: { organizationId: org, estado: "ABIERTA" }, select: { id: true, numero: true, total: true, paciente: { select: { nombre: true } }, pagos: { where: { anuladoEn: null }, select: { valor: true } } } }),
  ]);
  const ingresosMes = pagosMes._sum.valor ?? 0;
  const cobros = porCobrarDe(abiertas);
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
    <div className="space-y-6">
      <EncabezadoPagina titulo={saludo(ctx.usuario.name, ahora)} descripcion={`${fechaLarga(ahora)}. Lo que tu centro tiene para hoy.`} acciones={gestion && <AccionesMovil rol={ctx.rol} tipo={tipo} />} />
      {cumplimiento && <AvisoCumplimiento items={cumplimiento} />}

      <TableroHoy
        titulo="Agenda de hoy" citas={citasHoy.map(aTablero)} siguienteId={siguienteDe(citasHoy)} ficha hrefAgenda="/agenda"
        ordenes={{ filas: porAgendar.map(filaPorAgendar), total: totalPorAgendar, href: "/ordenes?estado=POR_AGENDAR" }}
        cobros={abre("/facturacion") ? { ...cobros, href: "/facturacion" } : undefined}
      >
        <section aria-label="Resumen del centro" className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          <Kpi titulo="Ingresos del mes" valor={cop(ingresosMes)} nota="Pagos recibidos" icono={Receipt} tono="success" />
          {abre("/cartera") && <Kpi titulo="Cartera" valor={cop(cobros.suma)} nota="Saldo por cobrar" href="/cartera" icono={Wallet} tono="info" />}
          <Kpi titulo="Citas de hoy" valor={citasHoy.length} nota={citasHoy.length ? `${pendientesCitas} por atender` : "Sin citas"} icono={CalendarDays} />
          {radiologico ? (
            <Kpi titulo="Doctores sin envíos" valor={inactivos.length} nota={inactivos.length ? "Más de 60 días sin remitir" : <span className="text-muted-foreground">Todos activos (60 días)</span>} href="/seguimiento-doctores" icono={UserRoundSearch} tono="warning" />
          ) : (
            <Kpi titulo="Pacientes" valor={pacientes} nota="Ver pacientes" href="/pacientes" icono={UserRound} tono="warning" />
          )}
          <Kpi titulo="Estudios sin paciente" valor={porAsignar} nota={porAsignar ? "Falta asignarlos" : "Todo al día"} href="/estudios?tab=por-asignar" icono={Inbox} tono="violet" />
          <Kpi titulo="Informes en borrador" valor={borradores} nota={borradores ? "Por firmar" : "Nada pendiente"} href="/informes?estado=BORRADOR" icono={FileText} />
        </section>
      </TableroHoy>

      <Accesos titulo="Gestión" accesos={accesos([["/usuarios", "Usuarios del centro", Users], ["/catalogo", "Catálogo y precios", Tags], ["/ajustes", "Salas y ajustes", Settings2], ["/reportes", "Reportes", ChartColumn]])} />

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

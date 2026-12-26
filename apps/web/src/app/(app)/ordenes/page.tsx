import { prisma, type Prisma } from "@dent-view/db";
import { ClipboardList, Plus, Search } from "lucide-react";
import Link from "next/link";
import { ViewTransition } from "react";
import { FilaEnlace } from "@/components/comunes/fila-enlace";
import { PendienteEnlace } from "@/components/comunes/pendiente-enlace";
import { TransicionFiltro } from "@/components/comunes/transicion-filtro";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ESTADOS_ORDEN, ETIQUETA_ESTADO_ORDEN, numeroDeBusqueda, numeroOrden, filtroPorAgendar } from "@/lib/ordenes";
import { cop, totalOrden } from "@/lib/precios";
import { GESTION } from "@/lib/roles";
import { idsPacientesPorNombre } from "@/lib/busqueda";
import { documentoDeBusqueda } from "@/lib/pacientes";
import { exigirContexto } from "@/lib/sesion";
import { Badge } from "@/components/ui/badge";
import { estadoRipsDeOrdenes } from "@/lib/rips/datos";
import { fechaCorta } from "@/lib/fechas";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { BadgeOrden } from "@/components/comunes/estado-badge";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { SegmentadoEnlaces } from "@/components/comunes/segmentado-enlaces";
import { FiltrosUrl } from "@/components/comunes/filtros-url";
import { bogotaAUtc, esFecha } from "@/lib/agenda";
import { calcularPagina } from "@/lib/paginacion";
import { moduloHabilitado } from "@/lib/tipo-centro";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";
import { Paginacion } from "@/components/comunes/paginacion";

export const dynamic = "force-dynamic";

const fecha = fechaCorta;

export default async function Ordenes({ searchParams }: { searchParams: Promise<{ estado?: string; q?: string; doctor?: string; desde?: string; hasta?: string; pagina?: string; rips?: string }> }) {
  const ctx = await exigirContexto();
  const { estado, q, doctor, desde: d0, hasta: h0, pagina, rips: rips0 } = await searchParams;
  const estadoValido = ESTADOS_ORDEN.find((e) => e === estado);
  const conAgenda = moduloHabilitado(await tipoDeCentro(ctx.organizationId), "agenda");
  const soloPorAgendar = conAgenda && estado === "POR_AGENDAR";
  const filtroEstado = soloPorAgendar ? "POR_AGENDAR" : estadoValido;
  const busqueda = q?.trim();
  const desde = esFecha(d0) ? d0 : undefined;
  const hasta = esFecha(h0) ? h0 : undefined;
  const esDoctor = ctx.rol === "doctor_remitente";
  // Los doctores del centro (los remitentes solo ven lo suyo, no necesitan el filtro).
  const doctores = esDoctor ? [] : await prisma.member.findMany({
    where: { organizationId: ctx.organizationId, role: "doctor_remitente" },
    select: { userId: true, user: { select: { name: true } } },
    orderBy: { user: { name: "asc" } },
  });
  const doctorValido = doctores.find((d) => d.userId === doctor)?.userId;

  const where: Prisma.OrdenWhereInput = { organizationId: ctx.organizationId };
  if (ctx.rol === "doctor_remitente") where.doctorRemitenteId = ctx.usuario.id;
  if (estadoValido) where.estado = estadoValido;
  if (soloPorAgendar) where.AND = [filtroPorAgendar(ctx.organizationId)]; // en AND porque el OR del primer nivel lo usa la búsqueda
  if (doctorValido) where.doctorRemitenteId = doctorValido;
  if (desde || hasta) where.creadoEn = { ...(desde ? { gte: bogotaAUtc(desde, 0) } : {}), ...(hasta ? { lt: bogotaAUtc(hasta, 24 * 60) } : {}) };
  if (busqueda) {
    const numero = numeroDeBusqueda(busqueda);
    where.OR = [
      { pacienteId: { in: await idsPacientesPorNombre(ctx.organizationId, busqueda) } },
      { paciente: { persona: { numeroDocumento: { contains: documentoDeBusqueda(busqueda) || "#sin-documento#" } } } },
      ...(numero !== null ? [{ numero }] : []),
    ];
  }
  // Columna y filtro RIPS: solo si el centro genera RIPS (el doctor remitente no los ve).
  const conRips = !esDoctor && !!(await prisma.configFacturacion.findUnique({ where: { organizationId: ctx.organizationId }, select: { generaRips: true } }))?.generaRips;
  const ripsFiltro = conRips && (rips0 === "lista" || rips0 === "incompleta") ? rips0 : undefined;
  if (ripsFiltro) {
    // shortcut: el estado RIPS se calcula en memoria; con decenas de miles de órdenes filtradas pasar a una columna persistida.
    const candidatas = await prisma.orden.findMany({ where, select: { id: true } });
    const estados = await estadoRipsDeOrdenes(ctx.organizationId, candidatas.map((c) => c.id));
    where.id = { in: candidatas.filter((c) => estados.get(c.id) === (ripsFiltro === "lista")).map((c) => c.id) };
  }
  const total = await prisma.orden.count({ where });
  const pg = calcularPagina(pagina, total);
  const ordenes = await prisma.orden.findMany({
    where,
    include: { paciente: { include: { persona: true } }, doctorRemitente: true, items: true },
    orderBy: { numero: "desc" },
    skip: pg.skip,
    take: pg.take,
  });
  const estadosRips = conRips ? await estadoRipsDeOrdenes(ctx.organizationId, ordenes.map((o) => o.id)) : new Map<string, boolean>();
  const puedeCrear = ctx.rol === "doctor_remitente" || (GESTION as readonly string[]).includes(ctx.rol);
  const extra = { ...(busqueda ? { q: busqueda } : {}), ...(doctorValido ? { doctor: doctorValido } : {}), ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}), ...(ripsFiltro ? { rips: ripsFiltro } : {}) };
  const enlace = (e?: string) => `/ordenes?${new URLSearchParams({ ...(e ? { estado: e } : {}), ...extra })}`;
  const hayFiltros = !!(busqueda || filtroEstado || doctorValido || desde || hasta || ripsFiltro);
  const enlaceRips = (v?: string) => `/ordenes?${new URLSearchParams({ ...(filtroEstado ? { estado: filtroEstado } : {}), ...extra, rips: v ?? "" })}`.replace(/&?rips=(&|$)/, "$1");

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Órdenes"
        descripcion="Solicitudes de estudios y su avance hasta la entrega."
        acciones={puedeCrear && (<Button asChild><Link href="/ordenes/nueva"><Plus /> Nueva orden</Link></Button>)}
      />

      <div className="flex flex-wrap items-center gap-2">
        <SegmentadoEnlaces
          etiqueta="Estado" valor={filtroEstado ?? ""}
          opciones={[{ valor: "", texto: "Todas", href: enlace() }, ...(conAgenda ? [{ valor: "POR_AGENDAR", texto: "Por agendar", href: enlace("POR_AGENDAR") }] : []), ...ESTADOS_ORDEN.map((e) => ({ valor: e, texto: ETIQUETA_ESTADO_ORDEN[e], href: enlace(e) }))]}
        />
        <form className="flex w-full items-center gap-2 sm:w-auto" role="search">
          {Object.entries({ ...(filtroEstado ? { estado: filtroEstado } : {}), ...extra, q: undefined }).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
          <Input name="q" defaultValue={busqueda} placeholder="Paciente, documento o #" aria-label="Buscar orden" className="w-full sm:w-64" />
          <Button type="submit" size="icon" variant="outline" aria-label="Buscar"><Search /></Button>
        </form>
      </div>

      {conRips && (
        <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground" aria-hidden>RIPS</span>
        <SegmentadoEnlaces
          etiqueta="RIPS" valor={ripsFiltro ?? ""}
          opciones={[{ valor: "", texto: "Todas", href: enlaceRips() }, { valor: "lista", texto: "Listas", href: enlaceRips("lista") }, { valor: "incompleta", texto: "Incompletas", href: enlaceRips("incompleta") }]}
        />
        </div>
      )}

      <FiltrosUrl filtros={[
        ...(esDoctor ? [] : [{ tipo: "select" as const, clave: "doctor", etiqueta: "Doctor remitente", todos: "Todos los doctores", ancho: "w-56", opciones: doctores.map((d) => ({ valor: d.userId, texto: d.user.name })) }]),
        { tipo: "fecha", clave: "desde", etiqueta: "Desde" },
        { tipo: "fecha", clave: "hasta", etiqueta: "Hasta" },
      ]} />

      <TransicionFiltro>
      <Card className="py-0">
        <CardContent className="px-0">
          {ordenes.length === 0 ? (
            <EstadoVacio
              icono={ClipboardList}
              titulo={hayFiltros ? "Ninguna orden coincide con los filtros." : "Aún no hay órdenes."}
              accion={puedeCrear && !hayFiltros && <Button asChild size="sm"><Link href="/ordenes/nueva"><Plus /> Crear la primera orden</Link></Button>}
            />
          ) : (
            <Table className="max-md:table-fixed">
              {/* En móvil la cabecera sale del flujo y los anchos de las celdas no aplican: los fija colgroup. */}
              <colgroup className="md:hidden"><col className="w-22" /><col /><col className="w-34" /></colgroup>
              <TableHeader className="max-md:sr-only">
                <TableRow>
                  <TableHead className="pl-4 max-md:w-20 md:pl-6">N.º</TableHead>
                  <TableHead className="hidden xl:table-cell">Fecha</TableHead>
                  <TableHead>Paciente</TableHead>
                  <TableHead className="hidden xl:table-cell">Doctor remitente</TableHead>
                  <TableHead className="hidden 2xl:table-cell">Servicios</TableHead>
                  <TableHead className="hidden 2xl:table-cell">Entrega</TableHead>
                  <TableHead className="hidden text-right xl:table-cell">Total</TableHead>
                  {conRips && <TableHead className="hidden md:table-cell">RIPS</TableHead>}
                  <TableHead className="pr-4 max-md:w-28 md:pr-6">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ordenes.map((o) => (
                  <FilaEnlace key={o.id}>
                    <TableCell className="pl-4 font-medium max-md:w-20 md:pl-6">
                      <Link href={`/ordenes/${o.id}`} data-enlace-fila className="underline-offset-4 hover:underline">
                        <ViewTransition name={`orden-${o.id}`} default="none" share="vt-viaje"><span className="inline-block">{numeroOrden(o.numero)}</span></ViewTransition>
                        <PendienteEnlace className="align-middle" />
                      </Link>
                    </TableCell>
                    <TableCell className="hidden xl:table-cell">{fecha(o.creadoEn)}</TableCell>
                    <TableCell className="max-w-[12rem] whitespace-normal capitalize max-md:max-w-none">
                      <span className="block capitalize md:truncate max-md:whitespace-normal max-md:break-words">{o.paciente.nombre.toLowerCase()}</span>
                      <span className="block text-xs text-muted-foreground xl:hidden">{fecha(o.creadoEn)} · {cop(totalOrden(o.items))}</span>
                      {conRips && <Badge className="mt-1 md:hidden" variant={estadosRips.get(o.id) ? "success" : "warning"}>RIPS {estadosRips.get(o.id) ? "lista" : "incompleta"}</Badge>}
                    </TableCell>
                    <TableCell className="hidden xl:table-cell">{o.doctorRemitente?.name ?? "—"}</TableCell>
                    <TableCell className="hidden max-w-[16rem] truncate text-muted-foreground 2xl:table-cell">
                      {o.items.map((i) => i.nombre).join(", ")}
                    </TableCell>
                    <TableCell className="hidden 2xl:table-cell">{o.entrega === "IMPRESA" ? "Impresa" : "Digital"}</TableCell>
                    <TableCell className="hidden text-right xl:table-cell">{cop(totalOrden(o.items))}</TableCell>
                    {conRips && <TableCell className="hidden md:table-cell"><Badge variant={estadosRips.get(o.id) ? "success" : "warning"}>{estadosRips.get(o.id) ? "Lista" : "Incompleta"}</Badge></TableCell>}
                    <TableCell className="pr-4 max-md:w-28 md:pr-6"><BadgeOrden estado={o.estado} /></TableCell>
                  </FilaEnlace>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      </TransicionFiltro>

      <Paginacion ruta="/ordenes" params={{ ...(filtroEstado ? { estado: filtroEstado } : {}), ...extra }} {...pg} total={total} />
    </div>
  );
}

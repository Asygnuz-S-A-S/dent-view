// Implementación independiente (sala limpia) a partir de docs/sala-limpia/01-documentos-e-informes.md
import { prisma } from "@dent-view/db";
import Link from "next/link";
import { CrearInformeBoton } from "@/components/informes/crear-informe-boton";
import { MembreteDialog } from "@/components/informes/membrete-dialog";
import { Badge } from "@/components/ui/badge";
import { FileText, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ESTADOS_INFORME, ETIQUETA_ESTADO_INFORME, type EstadoInforme } from "@/lib/informes";
import { numeroOrden } from "@/lib/ordenes";
import { ADMIN, MEDICOS } from "@/lib/roles";
import { exigirContexto } from "@/lib/sesion";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { FilaEnlace } from "@/components/comunes/fila-enlace";
import { Paginacion } from "@/components/comunes/paginacion";
import { PendienteEnlace } from "@/components/comunes/pendiente-enlace";
import { SegmentadoEnlaces } from "@/components/comunes/segmentado-enlaces";
import { TransicionFiltro } from "@/components/comunes/transicion-filtro";
import { Button } from "@/components/ui/button";
import { calcularPagina } from "@/lib/paginacion";

export const dynamic = "force-dynamic";
const fechaInforme = (i: { emitidoEn: Date | null; creadoEn: Date }) => (i.emitidoEn ?? i.creadoEn).toLocaleDateString("es-CO", { timeZone: "America/Bogota" });
const TODOS = ["admin_tenant", "recepcion", "especialista", "doctor_remitente"];

export default async function Informes({ searchParams }: { searchParams: Promise<{ estado?: string; pagina?: string; mios?: string }> }) {
  const ctx = await exigirContexto(TODOS);
  const org = ctx.organizationId;
  const esDoctor = ctx.rol === "doctor_remitente";
  const { estado: estadoParam, pagina, mios: miosParam } = await searchParams;
  // El remitente solo ve emitidos: para él no hay filtro de estado. Un valor inválido se ignora.
  const estado = esDoctor ? undefined : ESTADOS_INFORME.find((e) => e === estadoParam);
  // «Mis informes» (enlace de Inicio del especialista): misma condición que su conteo de borradores.
  const mios = !esDoctor && miosParam === "1";
  const enlace = (e?: string, soloMios = mios) => {
    const q = new URLSearchParams({ ...(e ? { estado: e } : {}), ...(soloMios ? { mios: "1" } : {}) }).toString();
    return q ? `/informes?${q}` : "/informes";
  };
  const ordenesDoctor = esDoctor ? await prisma.orden.findMany({ where: { organizationId: org, doctorRemitenteId: ctx.usuario.id }, select: { id: true } }) : [];
  const where = { organizationId: org, ...(esDoctor ? { estado: "EMITIDO" as const, ordenId: { in: ordenesDoctor.map((o) => o.id) } } : { ...(estado ? { estado } : {}), ...(mios ? { OR: [{ creadoPorId: ctx.usuario.id }, { firmanteId: ctx.usuario.id }] } : {}) }) };
  const total = await prisma.informe.count({ where });
  const pg = calcularPagina(pagina, total);
  const informes = await prisma.informe.findMany({ where, orderBy: [{ creadoEn: "desc" }, { id: "desc" }], skip: pg.skip, take: pg.take });
  const [pacientes, ordenes] = await Promise.all([
    prisma.pacienteTenant.findMany({ where: { organizationId: org, id: { in: informes.map((i) => i.pacienteId) } }, include: { persona: true } }),
    prisma.orden.findMany({ where: { organizationId: org, id: { in: informes.flatMap((i) => (i.ordenId ? [i.ordenId] : [])) } }, select: { id: true, numero: true } }),
  ]);
  const nombre = new Map(pacientes.map((p) => [p.id, p.nombre]));
  const numero = new Map(ordenes.map((o) => [o.id, o.numero]));

  const puedeRedactar = (MEDICOS as readonly string[]).includes(ctx.rol);
  const conInforme = new Set((await prisma.informe.findMany({ where: { organizationId: org, estado: { not: "ARCHIVADO" } }, select: { ordenId: true } })).flatMap((i) => (i.ordenId ? [i.ordenId] : [])));
  const pendientes = puedeRedactar
    ? (await prisma.orden.findMany({ where: { organizationId: org, estado: "TOMADA" }, include: { paciente: { include: { persona: true } } }, orderBy: { numero: "asc" } })).filter((o) => !conInforme.has(o.id))
    : [];
  const config = (ADMIN as readonly string[]).includes(ctx.rol) ? await prisma.configCentro.findUnique({ where: { organizationId: org } }) : null;

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Informes"
        descripcion="Informes por orden, con firma del especialista y versionado."
        acciones={(ADMIN as readonly string[]).includes(ctx.rol) && (<MembreteDialog inicial={{ nombre: config?.nombre ?? "", direccion: config?.direccion ?? "", telefono: config?.telefono ?? "", correo: config?.correo ?? "", registro: config?.registro ?? "" }} />)}
      />

      {pendientes.length > 0 && (
        <section className="space-y-3" aria-label="Por informar">
          <div>
            <h2 className="text-lg font-semibold">Por informar</h2>
            <p className="text-sm text-muted-foreground">{pendientes.length === 1 ? "1 orden tomada sin informe" : `${pendientes.length} órdenes tomadas sin informe`}</p>
          </div>
          <Card className="py-1"><CardContent>
            <ul className="divide-y">
              {pendientes.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0"><span className="mr-3 font-medium tabular-nums">{numeroOrden(o.numero)}</span><span className="inline-block align-bottom capitalize">{o.paciente.nombre.toLowerCase()}</span></span>
                  <CrearInformeBoton ordenId={o.id} variante="outline" />
                </li>
              ))}
            </ul>
          </CardContent></Card>
        </section>
      )}

      {!esDoctor && (
        <div className="flex flex-wrap items-center gap-2">
          <SegmentadoEnlaces
            etiqueta="Estado" valor={estado ?? ""}
            opciones={[{ valor: "", texto: "Todos", href: enlace() }, ...ESTADOS_INFORME.map((e) => ({ valor: e, texto: ETIQUETA_ESTADO_INFORME[e], href: enlace(e) }))]}
          />
          {mios && (
            <Button asChild variant="secondary" size="sm" className="max-md:h-11">
              <Link href={enlace(estado, false)} transitionTypes={["filtro"]} aria-label="Solo mis informes: quitar filtro">Solo mis informes <X /></Link>
            </Button>
          )}
        </div>
      )}

      <TransicionFiltro>
      <Card className="py-0"><CardContent className="px-0">
        {informes.length === 0 && (estado || mios) ? (
          <EstadoVacio icono={FileText} titulo={mios ? "Ningún informe tuyo con este filtro" : "Ningún informe en este estado"} accion={<Button asChild variant="outline" size="sm"><Link href="/informes" transitionTypes={["filtro"]}>Quitar filtro</Link></Button>} />
        ) : informes.length === 0 ? (
          <EstadoVacio icono={FileText} titulo="Aún no hay informes" descripcion="Redacta el primero desde una orden tomada o desde la lista de estudios." />
        ) : (
          <Table>
            <TableHeader className="max-md:sr-only"><TableRow>
              <TableHead className="pl-4 md:pl-6">Orden</TableHead><TableHead>Paciente</TableHead><TableHead className="hidden lg:table-cell">Versión</TableHead><TableHead className="hidden lg:table-cell">Estado</TableHead><TableHead className="hidden pr-6 lg:table-cell">Fecha</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {informes.map((i) => (
                <FilaEnlace key={i.id}>
                  <TableCell className="pl-4 font-medium md:pl-6"><Link data-enlace-fila className="underline-offset-4 hover:underline" href={`/informes/${i.id}`}>{i.ordenId && numero.has(i.ordenId) ? numeroOrden(numero.get(i.ordenId)!) : "Sin orden"}<PendienteEnlace className="ml-1 align-middle" /></Link></TableCell>
                  <TableCell className="max-w-[14rem] whitespace-normal">
                    <span className="block truncate capitalize">{nombre.get(i.pacienteId)?.toLowerCase() ?? "—"}</span>
                    {/* Hasta 1024 px se pliegan aquí el estado, la versión y la fecha. */}
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs text-muted-foreground lg:hidden">
                      <Badge variant={i.estado === "EMITIDO" ? "success" : "secondary"}>{ETIQUETA_ESTADO_INFORME[i.estado as EstadoInforme]}</Badge>
                      Versión {i.version}{!i.vigente && " (reemplazada)"} · {fechaInforme(i)}
                    </span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">Versión {i.version}{!i.vigente && " (reemplazada)"}</TableCell>
                  <TableCell className="hidden lg:table-cell"><Badge variant={i.estado === "EMITIDO" ? "success" : "secondary"}>{ETIQUETA_ESTADO_INFORME[i.estado as EstadoInforme]}</Badge></TableCell>
                  <TableCell className="hidden pr-6 lg:table-cell">{fechaInforme(i)}</TableCell>
                </FilaEnlace>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent></Card>
      </TransicionFiltro>

      <Paginacion ruta="/informes" params={{ estado, mios: mios ? "1" : undefined }} {...pg} total={total} />
    </div>
  );
}

// Implementación independiente (sala limpia) a partir de docs/sala-limpia/01-documentos-e-informes.md
import { prisma } from "@dent-view/db";
import Link from "next/link";
import { CrearInformeBoton } from "@/components/informes/crear-informe-boton";
import { MembreteDialog } from "@/components/informes/membrete-dialog";
import { Badge } from "@/components/ui/badge";
import { FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ETIQUETA_ESTADO_INFORME, type EstadoInforme } from "@/lib/informes";
import { numeroOrden } from "@/lib/ordenes";
import { ADMIN, MEDICOS } from "@/lib/roles";
import { exigirContexto } from "@/lib/sesion";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { EstadoVacio } from "@/components/comunes/estado-vacio";

export const dynamic = "force-dynamic";
const fechaInforme = (i: { emitidoEn: Date | null; creadoEn: Date }) => (i.emitidoEn ?? i.creadoEn).toLocaleDateString("es-CO", { timeZone: "America/Bogota" });
const TODOS = ["admin_tenant", "recepcion", "especialista", "doctor_remitente"];

export default async function Informes() {
  const ctx = await exigirContexto(TODOS);
  const org = ctx.organizationId;
  const esDoctor = ctx.rol === "doctor_remitente";
  const ordenesDoctor = esDoctor ? await prisma.orden.findMany({ where: { organizationId: org, doctorRemitenteId: ctx.usuario.id }, select: { id: true } }) : [];
  const informes = await prisma.informe.findMany({
    where: { organizationId: org, ...(esDoctor ? { estado: "EMITIDO", ordenId: { in: ordenesDoctor.map((o) => o.id) } } : {}) },
    orderBy: [{ creadoEn: "desc" }, { id: "desc" }], take: 100,
  });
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
        titulo="Informes radiológicos"
        descripcion="Informes por orden, con firma del especialista y versionado."
        acciones={(ADMIN as readonly string[]).includes(ctx.rol) && (<MembreteDialog inicial={{ nombre: config?.nombre ?? "", direccion: config?.direccion ?? "", telefono: config?.telefono ?? "", correo: config?.correo ?? "", registro: config?.registro ?? "" }} />)}
      />

      {pendientes.length > 0 && (
        <section className="space-y-3" aria-label="Por informar">
          <div>
            <h2 className="text-lg font-semibold">Por informar</h2>
            <p className="text-sm text-muted-foreground">{pendientes.length === 1 ? "1 orden tomada sin informe" : `${pendientes.length} órdenes tomadas sin informe`}</p>
          </div>
          <div>
            <ul className="divide-y">
              {pendientes.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0"><span className="mr-3 font-medium tabular-nums">{numeroOrden(o.numero)}</span><span className="inline-block align-bottom capitalize">{o.paciente.nombre.toLowerCase()}</span></span>
                  <CrearInformeBoton ordenId={o.id} variante="outline" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <Card className="py-0"><CardContent className="px-0">
        {informes.length === 0 ? (
          <EstadoVacio icono={FileText} titulo="Aún no hay informes" descripcion="Redacta el primero desde una orden tomada o desde la lista de estudios." />
        ) : (
          <Table>
            <TableHeader className="max-md:sr-only"><TableRow>
              <TableHead className="pl-4 md:pl-6">Orden</TableHead><TableHead>Paciente</TableHead><TableHead className="hidden sm:table-cell">Versión</TableHead><TableHead className="hidden sm:table-cell">Estado</TableHead><TableHead className="hidden pr-6 sm:table-cell">Fecha</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {informes.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="pl-4 font-medium md:pl-6"><Link className="underline-offset-4 hover:underline" href={`/informes/${i.id}`}>{i.ordenId && numero.has(i.ordenId) ? numeroOrden(numero.get(i.ordenId)!) : "Sin orden"}</Link></TableCell>
                  <TableCell className="max-w-[14rem] whitespace-normal">
                    <span className="block truncate capitalize">{nombre.get(i.pacienteId)?.toLowerCase() ?? "—"}</span>
                    {/* En móvil se pliegan aquí el estado y la fecha. */}
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs text-muted-foreground sm:hidden">
                      <Badge variant={i.estado === "EMITIDO" ? "default" : "secondary"}>{ETIQUETA_ESTADO_INFORME[i.estado as EstadoInforme]}</Badge>
                      {fechaInforme(i)}
                    </span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">v{i.version}{!i.vigente && " (sustituida)"}</TableCell>
                  <TableCell className="hidden sm:table-cell"><Badge variant={i.estado === "EMITIDO" ? "default" : "secondary"}>{ETIQUETA_ESTADO_INFORME[i.estado as EstadoInforme]}</Badge></TableCell>
                  <TableCell className="hidden pr-6 sm:table-cell">{fechaInforme(i)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent></Card>
    </div>
  );
}

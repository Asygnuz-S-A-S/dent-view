import { prisma } from "@dent-view/db";
import { Building2 } from "lucide-react";
import { EntrarCentro } from "@/components/plataforma/entrar-centro";
import { NuevoCentro } from "@/components/plataforma/nuevo-centro";
import { CambiarTipo } from "@/components/plataforma/cambiar-tipo";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { diaBogota, inicioDiaBogota } from "@/lib/inicio";
import { exigirSuperadmin } from "@/lib/sesion";
import { ETIQUETA_TIPO, esTipoCentro, TIPO_POR_DEFECTO } from "@/lib/tipo-centro";
import { fechaCorta } from "@/lib/fechas";
import { Paginacion } from "@/components/comunes/paginacion";
import { EstadoSolicitud } from "@/components/plataforma/estado-solicitud";
import { calcularPagina } from "@/lib/paginacion";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";

export const dynamic = "force-dynamic";

export default async function Plataforma({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await exigirSuperadmin();
  const { pagina: paginaParam } = await searchParams;
  const inicioMes = inicioDiaBogota(`${diaBogota(new Date()).slice(0, 7)}-01`);
  const totalSolicitudes = await prisma.solicitudDemo.count();
  const pg = calcularPagina(paginaParam, totalSolicitudes);
  const [centros, delMes, configs, solicitudes] = await Promise.all([
    prisma.organization.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { members: true, pacientes: true } } },
    }),
    prisma.estudio.groupBy({ by: ["organizationId"], where: { creadoEn: { gte: inicioMes } }, _count: true }),
    prisma.configCentro.findMany({ select: { organizationId: true, tipoCentro: true } }),
    prisma.solicitudDemo.findMany({ orderBy: { creadoEn: "desc" }, skip: pg.skip, take: pg.take }),
  ]);
  const tipos = new Map(configs.map((c) => [c.organizationId, c.tipoCentro]));
  const estudiosMes = new Map(delMes.map((g) => [g.organizationId, g._count]));

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Plataforma"
        descripcion="Centros de imágenes registrados en Mesial Hub."
        acciones={<NuevoCentro />}
      />

      <Card className="py-0">
        <CardContent className="px-0">
          {centros.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-10 text-center text-sm text-muted-foreground">
              <Building2 className="size-6" />
              Aún no hay centros. Crea el primero con “Nuevo centro”.
            </div>
          ) : (
            <Table className="max-md:table-fixed">
              <TableHeader className="max-md:sr-only">
                <TableRow>
                  <TableHead className="pl-4 md:pl-6">Centro</TableHead>
                  <TableHead className="hidden md:table-cell">Tipo</TableHead>
                  <TableHead className="hidden text-right md:table-cell">Miembros</TableHead>
                  <TableHead className="hidden text-right lg:table-cell">Pacientes</TableHead>
                  <TableHead className="hidden whitespace-normal text-right lg:table-cell">Estudios del mes</TableHead>
                  <TableHead className="hidden lg:table-cell">Creado</TableHead>
                  <TableHead className="pr-4 md:pr-6 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {centros.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-4 md:pl-6">
                      <div className="whitespace-normal break-words font-medium">{c.name}</div>
                      <div className="text-xs text-muted-foreground">{c.slug}</div>
                      <Badge className="mt-1 md:hidden" variant="info">{ETIQUETA_TIPO[esTipoCentro(tipos.get(c.id)) ? tipos.get(c.id)! : TIPO_POR_DEFECTO]}</Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="info">{ETIQUETA_TIPO[esTipoCentro(tipos.get(c.id)) ? tipos.get(c.id)! : TIPO_POR_DEFECTO]}</Badge>
                    </TableCell>
                    <TableCell className="hidden text-right tabular-nums md:table-cell">{c._count.members}</TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">{c._count.pacientes}</TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">{estudiosMes.get(c.id) ?? 0}</TableCell>
                    <TableCell className="hidden lg:table-cell">{fechaCorta(c.createdAt)}</TableCell>
                    <TableCell className="pr-4 md:pr-6 text-right"><div className="flex justify-end gap-1">
                        <CambiarTipo organizationId={c.id} nombre={c.name} actual={tipos.get(c.id) ?? TIPO_POR_DEFECTO} />
                        <EntrarCentro organizationId={c.id} nombre={c.name} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="titulo-solicitudes" className="space-y-3">
        <h2 id="titulo-solicitudes" className="text-lg font-semibold">Solicitudes de demo</h2>
        <Card className="py-0">
          <CardContent className="px-0">
            {solicitudes.length === 0 ? (
              <p className="p-10 text-center text-sm text-muted-foreground">Aún no hay solicitudes de demo.</p>
            ) : (
              <Table className="table-fixed" aria-labelledby="titulo-solicitudes">
                <TableHeader className="max-xl:sr-only">
                  <TableRow>
                    <TableHead className="pl-4 xl:pl-6">Centro</TableHead>
                    <TableHead className="hidden xl:table-cell xl:w-40">Tipo</TableHead>
                    <TableHead className="hidden xl:table-cell xl:w-28">Ciudad</TableHead>
                    <TableHead>Contacto</TableHead>
                    <TableHead className="hidden xl:table-cell xl:w-28">Fecha</TableHead>
                    <TableHead className="w-36 pr-4 xl:w-56 xl:pr-6">Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {solicitudes.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="pl-4 xl:pl-6">
                        <div className="whitespace-normal font-medium [overflow-wrap:anywhere]">{s.centro}</div>
                        <div className="whitespace-normal text-xs text-muted-foreground [overflow-wrap:anywhere]"><span className="xl:hidden">{ETIQUETA_TIPO[s.tipoCentro]} · </span>{s.nombre} · {s.ciudad} · {fechaCorta(s.creadoEn)}</div>
                        {s.mensaje && <div title={s.mensaje} className="mt-1 line-clamp-3 whitespace-normal text-xs text-muted-foreground [overflow-wrap:anywhere]">{s.mensaje}</div>}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell"><Badge variant="info">{ETIQUETA_TIPO[s.tipoCentro]}</Badge></TableCell>
                      <TableCell className="hidden xl:table-cell">{s.ciudad}</TableCell>
                      <TableCell className="whitespace-normal break-all text-sm">
                        <a className="underline underline-offset-4" href={`mailto:${s.correo}`}>{s.correo}</a><br />
                        <a className="underline underline-offset-4" href={`tel:+57${s.celular}`}>{s.celular}</a>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">{fechaCorta(s.creadoEn)}</TableCell>
                      <TableCell className="pr-4 xl:pr-6"><EstadoSolicitud id={s.id} centro={s.centro} actual={s.estado} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Paginacion ruta="/plataforma" params={{}} pagina={pg.pagina} paginas={pg.paginas} total={totalSolicitudes} desde={pg.desde} hasta={pg.hasta} />
      </section>
    </div>
  );
}

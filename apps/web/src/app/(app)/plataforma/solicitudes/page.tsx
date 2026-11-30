import { prisma } from "@dent-view/db";
import { Paginacion } from "@/components/comunes/paginacion";
import { EstadoSolicitud } from "@/components/plataforma/estado-solicitud";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fechaCorta } from "@/lib/fechas";
import { calcularPagina } from "@/lib/paginacion";
import { exigirSuperadmin } from "@/lib/sesion";
import { ETIQUETA_TIPO } from "@/lib/tipo-centro";

export const dynamic = "force-dynamic";

export default async function Solicitudes({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await exigirSuperadmin();
  const { pagina: paginaParam } = await searchParams;
  const total = await prisma.solicitudDemo.count();
  const pg = calcularPagina(paginaParam, total);
  const solicitudes = await prisma.solicitudDemo.findMany({ orderBy: { creadoEn: "desc" }, skip: pg.skip, take: pg.take });

  return (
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
      <Paginacion ruta="/plataforma/solicitudes" params={{}} pagina={pg.pagina} paginas={pg.paginas} total={total} desde={pg.desde} hasta={pg.hasta} />
    </section>
  );
}

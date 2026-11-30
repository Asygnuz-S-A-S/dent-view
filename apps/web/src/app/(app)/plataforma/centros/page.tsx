import { prisma } from "@dent-view/db";
import { Building2, Search } from "lucide-react";
import Link from "next/link";
import { Paginacion } from "@/components/comunes/paginacion";
import { CambiarTipo } from "@/components/plataforma/cambiar-tipo";
import { EntrarCentro } from "@/components/plataforma/entrar-centro";
import { NuevoCentro } from "@/components/plataforma/nuevo-centro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fechaCorta } from "@/lib/fechas";
import { diaBogota, inicioDiaBogota } from "@/lib/inicio";
import { calcularPagina } from "@/lib/paginacion";
import { exigirSuperadmin } from "@/lib/sesion";
import { ETIQUETA_TIPO, esTipoCentro, TIPO_POR_DEFECTO } from "@/lib/tipo-centro";

export const dynamic = "force-dynamic";

export default async function Centros({ searchParams }: { searchParams: Promise<{ q?: string; pagina?: string }> }) {
  await exigirSuperadmin();
  const { q: qBruto, pagina: paginaParam } = await searchParams;
  const q = (qBruto ?? "").trim().slice(0, 80);
  const where = q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { slug: { contains: q, mode: "insensitive" as const } }] } : {};
  const inicioMes = inicioDiaBogota(`${diaBogota(new Date()).slice(0, 7)}-01`);
  const total = await prisma.organization.count({ where });
  const pg = calcularPagina(paginaParam, total);
  const [centros, delMes, configs] = await Promise.all([
    prisma.organization.findMany({ where, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take, include: { _count: { select: { members: true, pacientes: true } } } }),
    prisma.estudio.groupBy({ by: ["organizationId"], where: { creadoEn: { gte: inicioMes } }, _count: true }),
    prisma.configCentro.findMany({ select: { organizationId: true, tipoCentro: true } }),
  ]);
  const tipos = new Map(configs.map((c) => [c.organizationId, c.tipoCentro]));
  const estudiosMes = new Map(delMes.map((g) => [g.organizationId, g._count]));
  const etiqueta = (id: string) => ETIQUETA_TIPO[esTipoCentro(tipos.get(id)) ? tipos.get(id)! : TIPO_POR_DEFECTO];

  return (
    <section aria-labelledby="titulo-centros" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="titulo-centros" className="text-lg font-semibold">Centros</h2>
        <div className="flex flex-wrap items-center gap-2">
          <form role="search" method="get" className="flex items-center gap-2">
            <label htmlFor="q-centros" className="sr-only">Buscar centro por nombre o slug</label>
            <Input id="q-centros" name="q" type="search" defaultValue={q} placeholder="Buscar centro…" className="h-11 w-48 md:h-9" />
            <Button type="submit" variant="outline" className="h-11 md:h-9" aria-label="Buscar"><Search /></Button>
          </form>
          <NuevoCentro />
        </div>
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          {centros.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-10 text-center text-sm text-muted-foreground">
              <Building2 className="size-6" />
              {q ? "Ningún centro coincide con la búsqueda." : "Aún no hay centros. Crea el primero con “Nuevo centro”."}
            </div>
          ) : (
            <Table className="max-md:table-fixed" aria-labelledby="titulo-centros">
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
                      <Link href={`/plataforma/centros/${c.id}`} className="block whitespace-normal break-words font-medium underline-offset-4 hover:underline">{c.name}</Link>
                      <div className="text-xs text-muted-foreground">{c.slug}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Badge className="md:hidden" variant="info">{etiqueta(c.id)}</Badge>
                        {c.suspendidoEn && <Badge variant="warning">Suspendido</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell"><Badge variant="info">{etiqueta(c.id)}</Badge></TableCell>
                    <TableCell className="hidden text-right tabular-nums md:table-cell">{c._count.members}</TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">{c._count.pacientes}</TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">{estudiosMes.get(c.id) ?? 0}</TableCell>
                    <TableCell className="hidden lg:table-cell">{fechaCorta(c.createdAt)}</TableCell>
                    <TableCell className="pr-4 md:pr-6 text-right"><div className="flex flex-wrap justify-end gap-1">
                      <Button asChild size="sm" variant="ghost"><Link href={`/plataforma/centros/${c.id}`} aria-label={`Ver ${c.name}`}>Ver</Link></Button>
                      <CambiarTipo organizationId={c.id} nombre={c.name} actual={tipos.get(c.id) ?? TIPO_POR_DEFECTO} />
                      <EntrarCentro organizationId={c.id} nombre={c.name} />
                    </div></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Paginacion ruta="/plataforma/centros" params={{ q: q || undefined }} pagina={pg.pagina} paginas={pg.paginas} total={total} desde={pg.desde} hasta={pg.hasta} />
    </section>
  );
}

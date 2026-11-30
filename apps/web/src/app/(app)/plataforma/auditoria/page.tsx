import { prisma, type Prisma } from "@dent-view/db";
import Link from "next/link";
import { Paginacion } from "@/components/comunes/paginacion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fechaHora } from "@/lib/fechas";
import { inicioDiaBogota } from "@/lib/inicio";
import { calcularPagina } from "@/lib/paginacion";
import { ETIQUETA_EVENTO } from "@/lib/plataforma";
import { exigirSuperadmin } from "@/lib/sesion";

export const dynamic = "force-dynamic";
type Params = { tipo?: string; centro?: string; actor?: string; desde?: string; hasta?: string; pagina?: string };
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const SELECT = "h-11 w-full rounded-lg border border-input bg-background px-2 text-sm md:h-9";

/** El detalle solo trae ids, correos enmascarados y valores simples; se muestra como pares clave: valor. */
function resumenDetalle(d: Prisma.JsonValue | null) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return "";
  return Object.entries(d).filter(([, v]) => ["string", "number", "boolean"].includes(typeof v)).map(([k, v]) => `${k}: ${String(v).slice(0, 120)}`).join(" · ");
}

export default async function Auditoria({ searchParams }: { searchParams: Promise<Params> }) {
  await exigirSuperadmin();
  const p = await searchParams;
  const tipo = p.tipo && p.tipo in ETIQUETA_EVENTO ? p.tipo : "";
  const centro = (p.centro ?? "").slice(0, 64);
  const actor = (p.actor ?? "").slice(0, 64);
  const desde = DIA.test(p.desde ?? "") ? p.desde! : "";
  const hasta = DIA.test(p.hasta ?? "") ? p.hasta! : "";
  const filtros: Prisma.EventoWhereInput[] = [
    tipo ? { tipo } : { OR: [{ tipo: { startsWith: "plataforma." } }, { tipo: "centro.tipo_cambiado" }] },
  ];
  if (centro) filtros.push({ organizationId: centro });
  if (actor) filtros.push({ actorId: actor });
  if (desde) filtros.push({ creadoEn: { gte: inicioDiaBogota(desde) } });
  if (hasta) filtros.push({ creadoEn: { lt: new Date(inicioDiaBogota(hasta).getTime() + 86_400_000) } });
  const where: Prisma.EventoWhereInput = { AND: filtros };

  const total = await prisma.evento.count({ where });
  const pg = calcularPagina(p.pagina, total);
  const [eventos, centros, superadmins] = await Promise.all([
    prisma.evento.findMany({ where, orderBy: { creadoEn: "desc" }, skip: pg.skip, take: pg.take, select: { id: true, tipo: true, actorId: true, detalle: true, creadoEn: true, organization: { select: { id: true, name: true } } } }),
    prisma.organization.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({ where: { role: "admin" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const ids = [...new Set(eventos.flatMap((e) => (e.actorId ? [e.actorId] : [])))];
  const actores = new Map((await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  const filtrosUrl = { tipo: tipo || undefined, centro: centro || undefined, actor: actor || undefined, desde: desde || undefined, hasta: hasta || undefined };

  return (
    <section aria-labelledby="titulo-auditoria" className="space-y-4">
      <h2 id="titulo-auditoria" className="text-lg font-semibold">Auditoría de plataforma</h2>
      <form method="get" aria-label="Filtros de auditoría" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
        <div className="grid gap-1"><label htmlFor="f-tipo" className="text-xs text-muted-foreground">Tipo</label>
          <select id="f-tipo" name="tipo" defaultValue={tipo} className={SELECT}><option value="">Todos</option>{Object.entries(ETIQUETA_EVENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="grid gap-1"><label htmlFor="f-centro" className="text-xs text-muted-foreground">Centro</label>
          <select id="f-centro" name="centro" defaultValue={centro} className={SELECT}><option value="">Todos</option>{centros.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="grid gap-1"><label htmlFor="f-actor" className="text-xs text-muted-foreground">Actor</label>
          <select id="f-actor" name="actor" defaultValue={actor} className={SELECT}><option value="">Todos</option>{superadmins.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
        <div className="grid gap-1"><label htmlFor="f-desde" className="text-xs text-muted-foreground">Desde</label><Input id="f-desde" name="desde" type="date" defaultValue={desde} className="h-11 md:h-9" /></div>
        <div className="grid gap-1"><label htmlFor="f-hasta" className="text-xs text-muted-foreground">Hasta</label><Input id="f-hasta" name="hasta" type="date" defaultValue={hasta} className="h-11 md:h-9" /></div>
        <div className="flex gap-2"><Button type="submit" className="h-11 flex-1 md:h-9">Filtrar</Button><Button asChild variant="outline" className="h-11 md:h-9"><Link href="/plataforma/auditoria">Limpiar</Link></Button></div>
      </form>

      <Card className="py-0"><CardContent className="px-0">
        {eventos.length === 0 ? <p className="p-10 text-center text-sm text-muted-foreground">No hay eventos con esos filtros.</p> : (
          <ul className="divide-y">
            {eventos.map((e) => (
              <li key={e.id} data-testid="evento" data-tipo={e.tipo} className="space-y-1 px-4 py-3 md:px-6">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-medium">{ETIQUETA_EVENTO[e.tipo] ?? e.tipo}</p>
                  <time dateTime={e.creadoEn.toISOString()} className="text-xs text-muted-foreground">{fechaHora(e.creadoEn)}</time>
                </div>
                <p className="text-xs text-muted-foreground">
                  {e.actorId ? `Por ${actores.get(e.actorId) ?? e.actorId}` : "Sin actor"}{e.organization ? ` · Centro: ${e.organization.name}` : ""}
                </p>
                {resumenDetalle(e.detalle) && <p className="break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">{resumenDetalle(e.detalle)}</p>}
              </li>
            ))}
          </ul>
        )}
      </CardContent></Card>
      <Paginacion ruta="/plataforma/auditoria" params={filtrosUrl} pagina={pg.pagina} paginas={pg.paginas} total={total} desde={pg.desde} hasta={pg.hasta} />
    </section>
  );
}

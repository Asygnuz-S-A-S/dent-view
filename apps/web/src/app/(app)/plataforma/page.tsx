import { prisma } from "@dent-view/db";
import { Building2, ClipboardList, FileSearch, PauseCircle, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Kpi } from "@/components/comunes/kpi";
import { fechaCorta } from "@/lib/fechas";
import { diaBogota, inicioDiaBogota } from "@/lib/inicio";
import { exigirSuperadmin } from "@/lib/sesion";
import { ETIQUETA_TIPO } from "@/lib/tipo-centro";

export const dynamic = "force-dynamic";

export default async function Resumen() {
  await exigirSuperadmin();
  const inicioMes = inicioDiaBogota(`${diaBogota(new Date()).slice(0, 7)}-01`);
  const [activos, suspendidos, usuarios, superadmins, estudiosMes, ordenesMes, nuevas, centros, solicitudes] = await Promise.all([
    prisma.organization.count({ where: { suspendidoEn: null } }),
    prisma.organization.count({ where: { suspendidoEn: { not: null } } }),
    prisma.user.count(),
    prisma.user.count({ where: { role: "admin" } }),
    prisma.estudio.count({ where: { creadoEn: { gte: inicioMes } } }),
    prisma.orden.count({ where: { creadoEn: { gte: inicioMes } } }),
    prisma.solicitudDemo.count({ where: { estado: "NUEVA" } }),
    prisma.organization.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, slug: true, createdAt: true, suspendidoEn: true } }),
    prisma.solicitudDemo.findMany({ orderBy: { creadoEn: "desc" }, take: 5, select: { id: true, centro: true, ciudad: true, tipoCentro: true, estado: true, creadoEn: true } }),
  ]);

  return (
    <div className="space-y-6">
      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Centros activos" valor={activos} icono={Building2} href="/plataforma/centros" />
        <Kpi titulo="Centros suspendidos" valor={suspendidos} icono={PauseCircle} tono={suspendidos ? "warning" : "primary"} href="/plataforma/centros" />
        <Kpi titulo="Usuarios totales" valor={usuarios} icono={Users} />
        <Kpi titulo="Superadmins" valor={superadmins} icono={ShieldCheck} href="/plataforma/superadmins" />
        <Kpi titulo="Estudios del mes" valor={estudiosMes} icono={FileSearch} />
        <Kpi titulo="Órdenes del mes" valor={ordenesMes} icono={ClipboardList} />
        <Kpi titulo="Solicitudes de demo nuevas" valor={nuevas} icono={ClipboardList} tono={nuevas ? "warning" : "primary"} href="/plataforma/solicitudes" className="col-span-2" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="ult-centros" className="space-y-3">
          <h2 id="ult-centros" className="text-lg font-semibold">Últimos centros</h2>
          <Card className="py-0"><CardContent className="px-0">
            {centros.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Aún no hay centros.</p> : (
              <ul className="divide-y">
                {centros.map((c) => (
                  <li key={c.id}>
                    <Link href={`/plataforma/centros/${c.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-3 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="min-w-0"><span className="block break-words font-medium">{c.name}</span><span className="block text-xs text-muted-foreground">{c.slug} · {fechaCorta(c.createdAt)}</span></span>
                      {c.suspendidoEn && <Badge variant="warning">Suspendido</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </section>

        <section aria-labelledby="ult-solicitudes" className="space-y-3">
          <h2 id="ult-solicitudes" className="text-lg font-semibold">Últimas solicitudes de demo</h2>
          <Card className="py-0"><CardContent className="px-0">
            {solicitudes.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Aún no hay solicitudes de demo.</p> : (
              <ul className="divide-y">
                {solicitudes.map((s) => (
                  <li key={s.id}>
                    <Link href="/plataforma/solicitudes" className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-3 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="min-w-0"><span className="block break-words font-medium">{s.centro}</span><span className="block text-xs text-muted-foreground">{ETIQUETA_TIPO[s.tipoCentro]} · {s.ciudad} · {fechaCorta(s.creadoEn)}</span></span>
                      <Badge variant={s.estado === "NUEVA" ? "info" : "secondary"}>{s.estado === "NUEVA" ? "Nueva" : s.estado === "CONTACTADA" ? "Contactada" : "Descartada"}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </section>
      </div>
    </div>
  );
}

import { prisma } from "@dent-view/db";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccionesCentro } from "@/components/plataforma/acciones-centro";
import { AccionesMiembro } from "@/components/plataforma/acciones-miembro";
import { CambiarTipo } from "@/components/plataforma/cambiar-tipo";
import { EntrarCentro } from "@/components/plataforma/entrar-centro";
import { Kpi } from "@/components/comunes/kpi";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { fechaCorta, fechaHora } from "@/lib/fechas";
import { ETIQUETA_ROL_CENTRO as ETIQUETA_ROL } from "@/lib/plataforma";
import { ultimoAcceso } from "@/lib/plataforma-servidor";
import { exigirSuperadmin } from "@/lib/sesion";
import { ETIQUETA_TIPO, TIPO_POR_DEFECTO } from "@/lib/tipo-centro";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";

export const dynamic = "force-dynamic";

export default async function DetalleCentro({ params }: { params: Promise<{ id: string }> }) {
  await exigirSuperadmin();
  const { id } = await params;
  const centro = await prisma.organization.findUnique({
    where: { id },
    include: { members: { orderBy: { createdAt: "asc" }, include: { user: { select: { id: true, name: true, email: true, role: true, twoFactorEnabled: true } } } } },
  });
  if (!centro) notFound();
  const [tipo, pacientes, ordenes, estudios] = await Promise.all([
    tipoDeCentro(id),
    prisma.pacienteTenant.count({ where: { organizationId: id } }),
    prisma.orden.count({ where: { organizationId: id } }),
    prisma.estudio.count({ where: { organizationId: id } }),
  ]);
  const acceso = await ultimoAcceso(centro.members.map((m) => m.userId));
  const ultimo = [...acceso.values()].sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  const miembros = centro.members.filter((m) => m.user.role !== "admin");

  return (
    <div className="space-y-6">
      <Link href="/plataforma/centros" className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:underline md:min-h-0"><ChevronLeft className="size-4" /> Centros</Link>

      <section aria-labelledby="titulo-centro" className="space-y-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 id="titulo-centro" className="text-xl font-semibold break-words md:text-2xl">{centro.name}</h2>
            {centro.suspendidoEn && <Badge variant="warning">Suspendido</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">{centro.slug} · {ETIQUETA_TIPO[tipo ?? TIPO_POR_DEFECTO]} · creado el {fechaCorta(centro.createdAt)}</p>
          {centro.suspendidoEn && <p role="status" className="text-sm text-warning-ink">Suspendido el {fechaHora(centro.suspendidoEn)}{centro.suspendidoMotivo ? `: ${centro.suspendidoMotivo}` : ""}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <EntrarCentro organizationId={centro.id} nombre={centro.name} />
          <CambiarTipo organizationId={centro.id} nombre={centro.name} actual={tipo} />
          <AccionesCentro organizationId={centro.id} nombre={centro.name} suspendido={!!centro.suspendidoEn} />
        </div>
      </section>

      <section aria-label="Métricas" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi titulo="Miembros" valor={centro.members.length} />
        <Kpi titulo="Pacientes" valor={pacientes} />
        <Kpi titulo="Órdenes" valor={ordenes} />
        <Kpi titulo="Estudios" valor={estudios} />
        <Kpi titulo="Último ingreso" valor={<span className="text-lg sm:text-xl">{ultimo ? fechaHora(ultimo) : "—"}</span>} nota="De algún miembro" className="col-span-2 lg:col-span-1" />
      </section>

      <section aria-labelledby="titulo-miembros" className="space-y-3">
        <h2 id="titulo-miembros" className="text-lg font-semibold">Miembros</h2>
        <Card className="py-0"><CardContent className="px-0">
          {miembros.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Sin miembros.</p> : (
            <ul className="divide-y">
              {miembros.map((m) => (
                <li key={m.id} data-testid="miembro" className="space-y-3 px-4 py-4 md:px-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{m.user.name}</p>
                      <p className="break-all text-xs text-muted-foreground">{m.user.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge variant="secondary">{ETIQUETA_ROL[m.role] ?? m.role}</Badge>
                      <Badge variant={m.user.twoFactorEnabled ? "success" : "outline"}>{m.user.twoFactorEnabled ? "2FA activo" : "Sin 2FA"}</Badge>
                      <span className="text-muted-foreground">Último acceso: {acceso.has(m.userId) ? fechaHora(acceso.get(m.userId)) : "—"}</span>
                    </div>
                  </div>
                  <AccionesMiembro organizationId={centro.id} userId={m.userId} nombre={m.user.name} rol={m.role} />
                </li>
              ))}
            </ul>
          )}
        </CardContent></Card>
      </section>
    </div>
  );
}

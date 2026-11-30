import { prisma } from "@dent-view/db";
import { AccionesSuperadmin } from "@/components/plataforma/acciones-superadmin";
import { CrearSuperadmin } from "@/components/plataforma/crear-superadmin";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { fechaCorta, fechaHora } from "@/lib/fechas";
import { ultimoAcceso } from "@/lib/plataforma-servidor";
import { exigirSuperadmin } from "@/lib/sesion";

export const dynamic = "force-dynamic";

export default async function Superadmins() {
  const yo = await exigirSuperadmin();
  const usuarios = await prisma.user.findMany({
    where: { role: "admin" }, orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, twoFactorEnabled: true, debeCambiarClave: true, createdAt: true },
  });
  const acceso = await ultimoAcceso(usuarios.map((u) => u.id));

  return (
    <section aria-labelledby="titulo-superadmins" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="titulo-superadmins" className="text-lg font-semibold">Superadmins</h2>
        <CrearSuperadmin />
      </div>
      <Card className="py-0"><CardContent className="px-0">
        <ul className="divide-y">
          {usuarios.map((u) => (
            <li key={u.id} data-testid="superadmin" className="space-y-3 px-4 py-4 md:px-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words font-medium">{u.name}{u.id === yo.id && <span className="ml-2 text-xs font-normal text-muted-foreground">(tú)</span>}</p>
                  <p className="break-all text-xs text-muted-foreground">{u.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant={u.twoFactorEnabled ? "success" : "warning"}>{u.twoFactorEnabled ? "2FA activo" : "Sin 2FA"}</Badge>
                  {u.debeCambiarClave && <Badge variant="info">Debe cambiar la clave</Badge>}
                  <span className="text-muted-foreground">Último acceso: {acceso.has(u.id) ? fechaHora(acceso.get(u.id)) : "—"}</span>
                  <span className="text-muted-foreground">Creado: {fechaCorta(u.createdAt)}</span>
                </div>
              </div>
              <AccionesSuperadmin userId={u.id} nombre={u.name} propio={u.id === yo.id} />
            </li>
          ))}
        </ul>
      </CardContent></Card>
    </section>
  );
}

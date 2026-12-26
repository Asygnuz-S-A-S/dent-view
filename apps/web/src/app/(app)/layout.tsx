import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@dent-view/db";
import { AppSidebar } from "@/components/app-sidebar";
import { GuardaModulo } from "@/components/comunes/guarda-modulo";
import { BuscadorGlobal } from "@/components/comunes/buscador-global";
import { MenuUsuario } from "@/components/comunes/menu-usuario";
import { RutaNavegacion } from "@/components/comunes/ruta-navegacion";
import { AvisoInvitaciones } from "@/components/invitaciones/aviso-invitaciones";
import { BannerSuplantacion } from "@/components/plataforma/banner-suplantacion";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { auth } from "@/lib/auth";
import { ETIQUETA_ROL } from "@/lib/invitaciones";
import { cssMarca } from "@/lib/marca";
import { contextoActivo, obtenerSesion, sesionDeCentroSuspendido } from "@/lib/sesion";
import { versionApp } from "@/lib/version";
import { rutaBloqueada } from "@/lib/tipo-centro";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await contextoActivo();
  const sesion = await obtenerSesion();
  const superadmin = sesion?.user.role === "admin";
  // Un superadmin sin centro activo entra igual (a /plataforma); cualquier otro sin contexto, a ingresar.
  if (!ctx && !superadmin) redirect((await sesionDeCentroSuspendido()) ? "/suspendido" : "/ingresar");
  // Guard por tipo de centro (404 si la ruta es de un módulo deshabilitado); x-pathname lo pone proxy.ts.
  const tipo = ctx ? await tipoDeCentro(ctx.organizationId) : null;
  if (tipo && rutaBloqueada(tipo, (await headers()).get("x-pathname") ?? "/")) notFound();
  const orgs = ctx ? await auth.api.listOrganizations({ headers: await headers() }) : [];
  const activa = orgs.find((o) => o.id === ctx?.organizationId);
  const marca = ctx
    ? await prisma.configCentro.findUnique({ where: { organizationId: ctx.organizationId }, select: { nombre: true, logo: true, colorPrimario: true } })
    : null;
  // Solo se inyecta un hex validado (cssMarca devuelve null ante cualquier otro valor).
  const css = cssMarca(marca?.colorPrimario);
  // Una suplantación no puede responder invitaciones ajenas.
  const invitaciones = sesion && !sesion.session.impersonatedBy
    ? await prisma.invitation.findMany({
        where: { email: sesion.user.email.toLowerCase(), status: "pending", expiresAt: { gt: new Date() } },
        select: { id: true, role: true, organization: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      })
    : [];

  return (
    <TooltipProvider>
    {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
    <SidebarProvider>
      <AppSidebar
        orgs={orgs.map((o) => ({ id: o.id, name: o.name }))}
        activa={ctx?.organizationId ?? ""}
        rol={ctx?.rol ?? ""}
        superadmin={superadmin}
        tipo={tipo}
        marca={{ nombre: marca?.nombre || activa?.name || "Sin centro", logo: marca?.logo ?? null }}
        version={`${versionApp().version} · ${versionApp().sha}`}
      />
      <SidebarInset className="min-w-0 fondo-marca">
        {sesion?.session.impersonatedBy && <BannerSuplantacion centro={activa?.name ?? "el centro"} />}
        {invitaciones.length > 0 && (
          <AvisoInvitaciones invitaciones={invitaciones.map((i) => ({ id: i.id, centro: i.organization.name, rol: ETIQUETA_ROL[i.role ?? ""] ?? "miembro" }))} />
        )}
        <header className="encabezado-anclado sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 vidrio px-4 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:bg-linear-to-b after:from-background/60 after:to-transparent">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 max-md:hidden data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center" />
          {/* En móvil, el logo del centro (data URL validado al guardarlo); sin logo, su nombre. En escritorio ya está en el menú. */}
          {marca?.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo del centro como data URL
            <img src={marca.logo} alt={marca.nombre || activa?.name || "Centro"} className="h-8 max-w-40 min-w-0 object-contain md:hidden" />
          ) : (
            <span className="truncate text-base font-semibold text-sidebar-primary md:hidden">{marca?.nombre || activa?.name || "Plataforma"}</span>
          )}
          <RutaNavegacion tipo={tipo} />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {ctx && <BuscadorGlobal rol={ctx.rol} tipo={tipo} />}
            <MenuUsuario nombre={sesion!.user.name} correo={sesion!.user.email} />
          </div>
        </header>
        {/* SidebarInset ya es el <main> de la página: aquí solo un div (BUG-01). */}
        <div id="contenido" className="mx-auto w-full max-w-[96rem] min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
          {tipo ? <GuardaModulo tipo={tipo}>{children}</GuardaModulo> : children}
        </div>
      </SidebarInset>
    </SidebarProvider>
    </TooltipProvider>
  );
}

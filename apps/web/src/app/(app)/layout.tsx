import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@dent-view/db";
import { AppSidebar } from "@/components/app-sidebar";
import { GuardaModulo } from "@/components/comunes/guarda-modulo";
import { AccionesRapidas } from "@/components/comunes/acciones-rapidas";
import { CampanaAvisos, ProveedorAvisos } from "@/components/comunes/avisos";
import { BuscadorGlobal } from "@/components/comunes/buscador-global";
import { MenuUsuario } from "@/components/comunes/menu-usuario";
import { RutaNavegacion } from "@/components/comunes/ruta-navegacion";
import { AvisoInvitaciones } from "@/components/invitaciones/aviso-invitaciones";
import { BannerSuplantacion } from "@/components/plataforma/banner-suplantacion";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { auth } from "@/lib/auth";
import { cargarAvisos } from "@/lib/avisos";
import { ETIQUETA_ROL } from "@/lib/invitaciones";
import { cssMarca } from "@/lib/marca";
import { contextoActivo, obtenerSesion, sesionDeCentroSuspendido, faltaBienvenida } from "@/lib/sesion";
import { versionApp } from "@/lib/version";
import { puedeAbrir } from "@/lib/menu-perfil";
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

  const conCampana = !!ctx && (["/agenda", "/crm"] as const).some((h) => puedeAbrir(ctx.rol, tipo, h));
  // El layout se pinta aunque la página redirija a /bienvenida: sin completar el ingreso no viaja ningún nombre.
  const avisos = ctx && conCampana && !faltaBienvenida(ctx) ? await cargarAvisos(ctx, tipo) : { contadores: {}, avisos: [] };
  const menuAbierto = (await cookies()).get("sidebar_state")?.value !== "false";

  return (
    <TooltipProvider>
    {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
    <ProveedorAvisos key={ctx?.organizationId ?? ""} inicial={avisos} activo={conCampana}>
    <SidebarProvider defaultOpen={menuAbierto} className="fondo-app">
      <AppSidebar
        orgs={orgs.map((o) => ({ id: o.id, name: o.name }))}
        activa={ctx?.organizationId ?? ""}
        rol={ctx?.rol ?? ""}
        superadmin={superadmin}
        tipo={tipo}
        marca={{ nombre: marca?.nombre || activa?.name || "Sin centro", logo: marca?.logo ?? null }}
        version={`${versionApp().version} · ${versionApp().sha}`}
      />
      <SidebarInset className="min-w-0 bg-transparent">
        {sesion?.session.impersonatedBy && <BannerSuplantacion centro={activa?.name ?? "el centro"} />}
        {invitaciones.length > 0 && (
          <AvisoInvitaciones invitaciones={invitaciones.map((i) => ({ id: i.id, centro: i.organization.name, rol: ETIQUETA_ROL[i.role ?? ""] ?? "miembro" }))} />
        )}
        <header className="encabezado-anclado vidrio vidrio-barra barra-flotante @container/barra sticky top-2 z-10 mx-2 mt-2 flex h-15 shrink-0 items-center gap-2 rounded-[1.875rem] px-2 shadow-sm md:mx-4">
          <SidebarTrigger className="md:hidden" />
          {/* En móvil, el logo del centro (data URL validado al guardarlo); sin logo, su nombre. En escritorio ya está en el menú. */}
          {marca?.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo del centro como data URL
            <img src={marca.logo} alt={marca.nombre || activa?.name || "Centro"} className="h-8 max-w-28 min-w-0 object-contain md:hidden" />
          ) : (
            <span className="truncate text-base font-semibold text-sidebar-primary md:hidden">{marca?.nombre || activa?.name || "Plataforma"}</span>
          )}
          {ctx && <AccionesRapidas rol={ctx.rol} tipo={tipo} />}
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {ctx && <BuscadorGlobal rol={ctx.rol} tipo={tipo} />}
            {conCampana && <CampanaAvisos />}
            <MenuUsuario nombre={sesion!.user.name} correo={sesion!.user.email} />
          </div>
        </header>
        {/* SidebarInset ya es el <main> de la página: aquí solo un div (BUG-01). */}
        <div className="mx-auto w-full max-w-[96rem] px-4 md:px-6 md:pt-5 empty:hidden"><RutaNavegacion tipo={tipo} /></div>
        <div id="contenido" className="mx-auto w-full max-w-[96rem] min-w-0 flex-1 px-4 py-6 md:px-6 md:pt-2 md:pb-8">
          {tipo ? <GuardaModulo tipo={tipo}>{children}</GuardaModulo> : children}
        </div>
      </SidebarInset>
    </SidebarProvider>
    </ProveedorAvisos>
    </TooltipProvider>
  );
}

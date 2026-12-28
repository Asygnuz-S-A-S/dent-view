"use client";

import { Building2, Check, ChevronRight, ChevronsUpDown, Ellipsis, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useSyncExternalStore } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAvisos } from "@/components/comunes/avisos";
import { Deslizante } from "@/components/comunes/deslizante";
import { PendienteEnlace } from "@/components/comunes/pendiente-enlace";
import { Logo } from "@/components/marca/logo";
import { authClient } from "@/lib/auth-client";
import { menuPerfil, NAV, type ItemMenu } from "@/lib/menu-perfil";
import { etiquetaModulo, moduloDeRuta, type Modulo, type TipoCentro } from "@/lib/tipo-centro";

export const ROL_ETIQUETA: Record<string, string> = {
  admin_tenant: "Administrador",
  recepcion: "Recepción",
  especialista: "Especialista",
  doctor_remitente: "Doctor remitente",
};

// Sobre el borde derecho del ítem, sin ocupar sitio; va antes del texto porque el botón recorta el último span.
const PENDIENTE = "absolute right-2 group-data-[collapsible=icon]:right-0";

// Ítem activo: pastilla del color del centro, que se desliza de uno a otro (Deslizante). Los iconos se mueven un poco al apuntar.
const ACTIVO = "h-11 gap-3 rounded-3xl px-3.5 font-medium transition-[width,height,padding,color,background-color] duration-200 hover:bg-foreground/6 [&>svg]:transition-transform motion-safe:hover:[&>svg]:scale-115 data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground data-active:shadow-sm data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground";

const CLAVE_MAS = "dv:menu-mas";
const leerMas = () => { try { return localStorage.getItem(CLAVE_MAS); } catch { return null; } };
const suscribirMas = (cb: () => void) => {
  window.addEventListener(CLAVE_MAS, cb);
  return () => window.removeEventListener(CLAVE_MAS, cb);
};

type Props = {
  orgs: { id: string; name: string }[];
  activa: string;
  rol: string;
  superadmin: boolean;
  /** Tipo del centro activo (null sin centro): filtra los módulos del menú. */
  tipo: TipoCentro | null;
  /** Versión desplegada (p. ej. 2026.11.26-r45 · a1b2c3d): sirve para saber qué build se está viendo. */
  version?: string;
  /** Marca del centro activo: nombre comercial y logo (data URL). */
  marca: { nombre: string; logo: string | null };
};

export function AppSidebar({ orgs, activa, rol, superadmin, tipo, marca, version }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  // El layout persiste: sin esto la hoja del menú móvil queda tapando la página a la que se navegó.
  const { setOpenMobile } = useSidebar();
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);
  // Tocar la página actual no cambia pathname.
  const cerrarSiActual = (href: string) => () => { if (href === pathname) setOpenMobile(false); };
  // /convenios/beneficios tiene su propio ítem: no enciende también "Convenios y tarifas".
  const activo = (href: string) => (pathname === href || pathname.startsWith(`${href}/`)) && !(href === "/convenios" && pathname.startsWith("/convenios/beneficios"));
  const { principales, mas } = menuPerfil(rol, tipo);
  const { contadores } = useAvisos();
  // Estado de "Más" recordado por viewer; el servidor y la hidratación parten de cerrado.
  const guardado = useSyncExternalStore(suscribirMas, leerMas, () => null);
  // La ruta activa solo da el valor por defecto: una preferencia guardada ("1"/"0") manda.
  const abierto = guardado === null ? mas.some((i) => activo(i.href)) : guardado === "1";
  const alternar = () => {
    try { localStorage.setItem(CLAVE_MAS, abierto ? "0" : "1"); } catch { /* sin almacenamiento: no se recuerda */ }
    window.dispatchEvent(new Event(CLAVE_MAS));
  };
  const item = ({ href, label: base, icon: Icono }: ItemMenu) => {
    const label = tipo ? etiquetaModulo(tipo, moduloDeRuta(href) as Modulo, base) : base;
    const n = contadores[href] ?? 0;
    const idContador = `pendientes${href.replaceAll("/", "-")}`;
    return (
      <SidebarMenuItem key={href}>
        <SidebarMenuButton asChild tooltip={label} isActive={activo(href)} className={ACTIVO}>
          <Link href={href} onClick={cerrarSiActual(href)} aria-describedby={n ? idContador : undefined}>
            <Icono />
            <PendienteEnlace className={PENDIENTE} />
            <span>{label}</span>
          </Link>
        </SidebarMenuButton>
        {/* Fuera del enlace: así su nombre accesible sigue siendo solo el de la sección. */}
        {n > 0 && (
          <span id={idContador} className="tono tono-aqua pointer-events-none absolute top-1/2 right-2.5 flex h-5.5 min-w-5.5 -translate-y-1/2 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums transition-all duration-300 group-data-[collapsible=icon]:top-1.5 group-data-[collapsible=icon]:-right-0.5 group-data-[collapsible=icon]:h-4.5 group-data-[collapsible=icon]:min-w-4.5 group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:text-[10px]">
            {n > 99 ? "99+" : n}<span className="sr-only"> pendientes</span>
          </span>
        )}
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar collapsible="icon" variant="floating">
      <SidebarHeader className="p-3 pb-1 md:flex-row md:items-center md:justify-between group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-2">
        <Link href="/inicio" onClick={cerrarSiActual("/inicio")} aria-label="Mesial Hub, inicio" className="flex h-10 max-md:h-11 items-center px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Logo className="h-5 group-data-[collapsible=icon]:hidden" />
          <Logo variante="simbolo" className="hidden size-6 group-data-[collapsible=icon]:inline-flex" />
        </Link>
        <SidebarTrigger className="size-10 text-muted-foreground max-md:hidden" />
      </SidebarHeader>

      <SidebarContent className="difuminado relative">
        <Deslizante />
        <SidebarGroup>
          <SidebarMenu>{principales.map(item)}</SidebarMenu>
        </SidebarGroup>
        {mas.length > 0 && (
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Más" aria-expanded={abierto} aria-controls="menu-mas" onClick={alternar} className="h-11 gap-3 rounded-3xl px-3.5 text-muted-foreground">
                  <Ellipsis />
                  <span>Más</span>
                  <ChevronRight className={`ml-auto transition-transform group-data-[collapsible=icon]:hidden motion-reduce:transition-none ${abierto ? "rotate-90" : ""}`} aria-hidden />
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            {/* Se queda en el DOM (solo oculto) para que el menú completo siga presente. */}
            <SidebarMenu id="menu-mas" hidden={!abierto} className="[&[hidden]]:hidden">
              {/* Rótulos como <li> de texto, dentro de la misma lista (sin listas anidadas). */}
              {NAV.map(({ grupo, items }) => {
                const delGrupo = mas.filter((i) => items.includes(i));
                return delGrupo.length > 0 && (
                  <Fragment key={grupo}>
                    <li className="px-2 pt-3 pb-1 text-xs font-medium text-muted-foreground group-data-[collapsible=icon]:hidden">{grupo}</li>
                    {delGrupo.map(item)}
                  </Fragment>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        )}
        {superadmin && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs font-medium tracking-normal normal-case">Superadmin</SidebarGroupLabel>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Plataforma" isActive={activo("/plataforma")} className={ACTIVO}>
                  <Link href="/plataforma" onClick={cerrarSiActual("/plataforma")}>
                    <ShieldCheck />
                    <PendienteEnlace className={PENDIENTE} />
                    <span>Plataforma</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="h-14 rounded-2xl bg-card/60 px-2.5 shadow-xs group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:shadow-none data-[state=open]:bg-sidebar-accent">
                  {marca.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- logo del centro como data URL
                    <img src={marca.logo} alt="" className="size-8 shrink-0 rounded-lg border bg-white object-contain" />
                  ) : (
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                      <Building2 className="size-4" aria-hidden />
                    </div>
                  )}
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{marca.nombre}</span>
                    <span className="truncate text-xs text-muted-foreground">{ROL_ETIQUETA[rol] ?? rol}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-56" align="start" side="top">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Centros</DropdownMenuLabel>
                {orgs.map((o) => (
                  <DropdownMenuItem
                    key={o.id}
                    onSelect={async () => {
                      await authClient.organization.setActive({ organizationId: o.id });
                      router.refresh();
                    }}
                  >
                    {o.name}
                    {o.id === activa && <Check className="ml-auto size-4" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
        {version && <p className="px-2 text-[10px] text-muted-foreground group-data-[collapsible=icon]:hidden" title="Versión desplegada">{version}</p>}
      </SidebarFooter>
    </Sidebar>
  );
}

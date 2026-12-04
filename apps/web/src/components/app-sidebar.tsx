"use client";

import { Building2, Check, ChevronRight, ChevronsUpDown, CircleUser, Ellipsis, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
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
  SidebarRail,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/marca/logo";
import { SelectorTema } from "@/components/comunes/selector-tema";
import { authClient } from "@/lib/auth-client";
import { menuPerfil, type ItemMenu } from "@/lib/menu-perfil";
import { etiquetaModulo, moduloDeRuta, type Modulo, type TipoCentro } from "@/lib/tipo-centro";

export const ROL_ETIQUETA: Record<string, string> = {
  admin_tenant: "Administrador",
  recepcion: "Recepción",
  especialista: "Especialista",
  doctor_remitente: "Doctor remitente",
};

// Ítem activo: peso medio e icono en el color del centro.
const ACTIVO = "data-[active=true]:font-medium data-[active=true]:[&>svg]:text-sidebar-primary";

const CLAVE_MAS = "dv:menu-mas";
const leerMas = () => { try { return localStorage.getItem(CLAVE_MAS); } catch { return null; } };
const suscribirMas = (cb: () => void) => {
  window.addEventListener(CLAVE_MAS, cb);
  return () => window.removeEventListener(CLAVE_MAS, cb);
};

const iniciales = (s: string) =>
  s.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

type Props = {
  orgs: { id: string; name: string }[];
  activa: string;
  rol: string;
  superadmin: boolean;
  /** Tipo del centro activo (null sin centro): filtra los módulos del menú. */
  tipo: TipoCentro | null;
  usuario: { nombre: string; correo: string };
  /** Versión desplegada (p. ej. 2026.11.26-r45 · a1b2c3d): sirve para saber qué build se está viendo. */
  version?: string;
  /** Marca del centro activo: nombre comercial y logo (data URL). */
  marca: { nombre: string; logo: string | null };
};

export function AppSidebar({ orgs, activa, rol, superadmin, tipo, usuario, marca, version }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  // /convenios/beneficios tiene su propio ítem: no enciende también "Convenios y tarifas".
  const activo = (href: string) => (pathname === href || pathname.startsWith(`${href}/`)) && !(href === "/convenios" && pathname.startsWith("/convenios/beneficios"));
  const { principales, mas } = menuPerfil(rol, tipo);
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
    return (
      <SidebarMenuItem key={href}>
        <SidebarMenuButton asChild tooltip={label} isActive={activo(href)} className={ACTIVO}>
          <Link href={href}>
            <Icono />
            <span>{label}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link href="/inicio" aria-label="Mesial Hub, inicio" className="flex h-10 max-md:h-11 items-center px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Logo className="h-5 group-data-[collapsible=icon]:hidden" />
          <Logo variante="simbolo" className="hidden size-6 group-data-[collapsible=icon]:inline-flex" />
        </Link>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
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
              <DropdownMenuContent className="min-w-56" align="start">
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
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>{principales.map(item)}</SidebarMenu>
        </SidebarGroup>
        {mas.length > 0 && (
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Más" aria-expanded={abierto} aria-controls="menu-mas" onClick={alternar} className="text-muted-foreground">
                  <Ellipsis />
                  <span>Más</span>
                  <ChevronRight className={`ml-auto transition-transform motion-reduce:transition-none ${abierto ? "rotate-90" : ""}`} aria-hidden />
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            {/* Se queda en el DOM (solo oculto) para que el menú completo siga presente. */}
            <SidebarMenu id="menu-mas" hidden={!abierto} className="[&[hidden]]:hidden">{mas.map(item)}</SidebarMenu>
          </SidebarGroup>
        )}
        {superadmin && (
          <SidebarGroup>
            <SidebarGroupLabel>Superadmin</SidebarGroupLabel>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Plataforma" isActive={activo("/plataforma")} className={ACTIVO}>
                  <Link href="/plataforma">
                    <ShieldCheck />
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
                <SidebarMenuButton size="lg">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg">{iniciales(usuario.nombre)}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{usuario.nombre}</span>
                    <span className="truncate text-xs text-muted-foreground">{usuario.correo}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-56" side="top" align="end">
                <DropdownMenuLabel className="font-normal">{usuario.correo}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/perfil"><CircleUser /> Mi perfil</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <SelectorTema />
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={async () => {
                    await authClient.signOut();
                    router.push("/ingresar");
                    router.refresh();
                  }}
                >
                  <LogOut /> Salir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
        {version && <p className="px-2 pb-1 text-[10px] text-muted-foreground group-data-[collapsible=icon]:hidden" title="Versión desplegada">{version}</p>}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

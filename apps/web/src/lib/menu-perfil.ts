import {
  CalendarDays, ClipboardList, House, ScanLine, Settings2, HardDriveUpload, Plug,
  Stethoscope, Tags, Upload, Handshake, Users, UserRound, Receipt, Wallet, FlaskConical, ChartColumn, FileText, PhoneCall, Bell, Lock, Video, Target, UserRoundSearch, Calculator, Send, ListChecks, Scale, BadgePercent,
  type LucideIcon,
} from "lucide-react";
import { CLINICOS, GESTION } from "./roles";
import { normalizar } from "./texto";
import { etiquetaModulo, moduloDeRuta, moduloHabilitado, type Modulo, type TipoCentro } from "./tipo-centro";

export type ItemMenu = { href: string; label: string; icon: LucideIcon; roles: string[] };

const TODOS = ["admin_tenant", "recepcion", "especialista", "doctor_remitente"];
export const NAV: { grupo: string; items: ItemMenu[] }[] = [
  {
    grupo: "Gestión",
    items: [
      { href: "/inicio", label: "Inicio", icon: House, roles: TODOS },
      { href: "/pacientes", label: "Pacientes", icon: UserRound, roles: TODOS },
      { href: "/ordenes", label: "Órdenes", icon: ClipboardList, roles: TODOS },
      { href: "/agenda", label: "Agenda", icon: CalendarDays, roles: ["admin_tenant", "recepcion", "especialista"] },
      { href: "/remisiones", label: "Remisiones", icon: Send, roles: ["admin_tenant", "recepcion", "especialista"] },
      { href: "/estudios", label: "Estudios", icon: ScanLine, roles: TODOS },
      { href: "/cargar", label: "Cargar estudios", icon: Upload, roles: ["admin_tenant", "recepcion", "especialista"] },
      { href: "/informes", label: "Informes", icon: FileText, roles: TODOS },
      { href: "/seguimiento", label: "Seguimiento", icon: PhoneCall, roles: ["admin_tenant", "recepcion", "especialista"] },
      { href: "/valoraciones", label: "Valoraciones virtuales", icon: Video, roles: ["admin_tenant", "recepcion", "especialista"] },
      { href: "/crm", label: "CRM", icon: Target, roles: ["admin_tenant", "recepcion", "especialista"] },
      { href: "/seguimiento-doctores", label: "Seguimiento de doctores", icon: UserRoundSearch, roles: ["admin_tenant", "recepcion"] },
      { href: "/doctores", label: "Doctores remitentes", icon: Stethoscope, roles: ["admin_tenant", "recepcion"] },
      { href: "/laboratorio", label: "Laboratorio", icon: FlaskConical, roles: ["admin_tenant", "recepcion", "especialista"] },
    ],
  },
  {
    grupo: "Finanzas",
    items: [
      { href: "/facturacion", label: "Facturación", icon: Receipt, roles: ["admin_tenant", "recepcion"] },
      { href: "/cartera", label: "Cartera", icon: Wallet, roles: ["admin_tenant", "recepcion"] },
      { href: "/presupuestos", label: "Presupuestos", icon: Calculator, roles: ["admin_tenant", "recepcion", "especialista"] },
      { href: "/planes", label: "Planes de tratamiento", icon: ListChecks, roles: ["admin_tenant", "recepcion", "especialista"] },
      { href: "/reportes", label: "Reportes", icon: ChartColumn, roles: ["admin_tenant"] },
    ],
  },
  {
    grupo: "Configuración",
    items: [
      { href: "/catalogo", label: "Catálogo y precios", icon: Tags, roles: ["admin_tenant"] },
      { href: "/convenios", label: "Convenios y tarifas", icon: Handshake, roles: ["admin_tenant"] },
      { href: "/convenios/beneficios", label: "Beneficios por volumen", icon: BadgePercent, roles: ["admin_tenant"] },
      { href: "/usuarios", label: "Usuarios del centro", icon: Users, roles: ["admin_tenant"] },
      { href: "/ajustes", label: "Salas y ajustes", icon: Settings2, roles: ["admin_tenant"] },
      { href: "/ingesta", label: "Estaciones de ingesta", icon: HardDriveUpload, roles: ["admin_tenant"] },
      { href: "/integraciones", label: "Integraciones", icon: Plug, roles: ["admin_tenant"] },
      { href: "/notificaciones", label: "Notificaciones", icon: Bell, roles: ["admin_tenant"] },
      { href: "/cumplimiento", label: "Cumplimiento", icon: Scale, roles: ["admin_tenant"] },
      { href: "/proteccion-datos", label: "Protección de datos", icon: Lock, roles: ["admin_tenant", "recepcion"] },
    ],
  },
];


const MAX_PRINCIPALES = 7;
const h = (...ms: string[]) => ms.map((m) => `/${m}`);
// Orden de los ítems principales por perfil; lo que el tipo o el rol no tengan se omite. Solo ordena: el filtro de visibilidad es `itemsVisibles`.
const PRIORIDAD: Record<string, string[]> = {
  especialista: h("inicio", "agenda", "pacientes", "planes", "informes", "estudios", "ordenes", "cargar"),
  recepcion: h("inicio", "agenda", "pacientes", "ordenes", "cargar", "facturacion", "cartera"),
  admin_tenant: h("inicio", "agenda", "pacientes", "ordenes", "facturacion", "reportes", "usuarios"),
  doctor_remitente: h("inicio", "pacientes", "ordenes", "estudios", "informes"),
};
const PRIORIDAD_LAB = h("inicio", "ordenes", "laboratorio", "pacientes", "facturacion", "cartera", "doctores");

/** Ítems que el rol ve en el tipo de centro (sin tipo, solo filtra por rol), en el orden de NAV. */
export const itemsVisibles = (rol: string, tipo: TipoCentro | null): ItemMenu[] =>
  NAV.flatMap((g) => g.items).filter((i) => i.roles.includes(rol) && (!tipo || moduloHabilitado(tipo, moduloDeRuta(i.href) as Modulo)));

/** Principales (máx. 7, en el orden del perfil) y "Más" (el resto de los visibles, en el orden de NAV). */
export function menuPerfil(rol: string, tipo: TipoCentro | null): { principales: ItemMenu[]; mas: ItemMenu[] } {
  const visibles = itemsVisibles(rol, tipo);
  const prioridad = tipo === "LABORATORIO_DENTAL" && rol !== "doctor_remitente" ? PRIORIDAD_LAB : (PRIORIDAD[rol] ?? []);
  const principales = prioridad.flatMap((href) => visibles.filter((i) => i.href === href)).slice(0, MAX_PRINCIPALES);
  return { principales, mas: visibles.filter((i) => !principales.includes(i)) };
}

/** Si el rol puede abrir esa ruta del menú en el tipo de centro (para no pintar enlaces que terminan en 404). */
export const puedeAbrir = (rol: string, tipo: TipoCentro | null, href: string) =>
  href === "/perfil" || itemsVisibles(rol, tipo).some((i) => i.href === href);

export type Accion = { id: "paciente" | "cita" | "orden"; label: string };
const enRol = (grupo: readonly string[], rol: string) => grupo.includes(rol);

/** Acciones rápidas que el rol puede ejecutar hoy (mismos permisos que las server actions y las páginas). */
export function accionesPerfil(rol: string, tipo: TipoCentro | null): Accion[] {
  const acciones: (Accion & { permitido: boolean; ruta: string })[] = [
    { id: "paciente", label: "Nuevo paciente", ruta: "/pacientes", permitido: enRol(GESTION, rol) },
    { id: "cita", label: "Nueva cita", ruta: "/agenda", permitido: enRol(CLINICOS, rol) },
    { id: "orden", label: "Nueva orden", ruta: "/ordenes", permitido: enRol(GESTION, rol) || rol === "doctor_remitente" },
  ];
  return acciones.filter((a) => a.permitido && puedeAbrir(rol, tipo, a.ruta)).map(({ id, label }) => ({ id, label }));
}

/** Filtra por coincidencia de texto sin tildes ni mayúsculas; texto vacío devuelve todo. */
export const filtrarPorTexto = <T extends { label: string }>(items: T[], q: string): T[] => {
  const n = normalizar(q);
  return n ? items.filter((i) => normalizar(i.label).includes(n)) : items;
};

// Páginas con encabezado que no están en el menú.
const FUERA_DEL_MENU = [
  { grupo: "Cuenta", href: "/perfil", label: "Mi perfil" },
  { grupo: "Superadmin", href: "/plataforma", label: "Plataforma" },
];

/** Sección del menú a la que pertenece una ruta (gana el href más largo); `exacta` si es esa misma página. */
export function rutaDe(pathname: string, tipo: TipoCentro | null) {
  const [seccion] = [...NAV.flatMap((g) => g.items.map(({ href, label }) => ({ grupo: g.grupo, href, label }))), ...FUERA_DEL_MENU]
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length);
  if (!seccion) return null;
  const label = tipo ? etiquetaModulo(tipo, moduloDeRuta(seccion.href) as Modulo, seccion.label) : seccion.label;
  return { ...seccion, label, exacta: pathname === seccion.href };
}

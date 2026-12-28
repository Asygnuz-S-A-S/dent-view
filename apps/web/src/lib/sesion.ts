import { prisma } from "@dent-view/db";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { debeActivarMfa } from "./perfil";
import { bloqueadoPorSuspension } from "./plataforma";
import { moduloHabilitado, type Modulo } from "./tipo-centro";
import { tipoDeCentro } from "./tipo-centro-servidor";

/** Sesión de Better Auth (una consulta por request). */
export const obtenerSesion = cache(async () => auth.api.getSession({ headers: await headers() }));

/** Sesión + organización activa + rol del usuario en ella. null si falta cualquiera. */
export async function contextoActivo() {
  const sesion = await obtenerSesion();
  const organizationId = sesion?.session.activeOrganizationId;
  if (!sesion || !organizationId) return null;
  const miembro = await prisma.member.findUnique({
    where: { organizationId_userId: { organizationId, userId: sesion.user.id } },
    include: { organization: { select: { suspendidoEn: true } } },
  });
  if (!miembro) return null;
  // suplantadoPor: id del superadmin cuando la sesión es una suplantación ("Entrar al centro").
  const suplantadoPor = sesion.session.impersonatedBy ?? null;
  // Centro suspendido: ningún miembro tiene contexto (páginas, acciones y rutas API se niegan); el superadmin sí.
  if (bloqueadoPorSuspension({ suspendidoEn: miembro.organization.suspendidoEn, superadmin: sesion.user.role === "admin", suplantado: !!suplantadoPor })) return null;
  return { usuario: sesion.user, organizationId, rol: miembro.role, suplantadoPor };
}

/** true si la sesión pertenece a un centro suspendido (para mostrar /suspendido en vez de mandar a ingresar). */
export async function sesionDeCentroSuspendido() {
  const sesion = await obtenerSesion();
  const organizationId = sesion?.session.activeOrganizationId;
  if (!sesion || !organizationId) return false;
  const miembro = await prisma.member.findUnique({
    where: { organizationId_userId: { organizationId, userId: sesion.user.id } },
    select: { organization: { select: { suspendidoEn: true } } },
  });
  return !!miembro && bloqueadoPorSuspension({ suspendidoEn: miembro.organization.suspendidoEn, superadmin: sesion.user.role === "admin", suplantado: !!sesion.session.impersonatedBy });
}

/** Clave temporal o MFA obligatorio pendientes: todavía no puede ver datos del centro. */
export const faltaBienvenida = (ctx: NonNullable<Awaited<ReturnType<typeof contextoActivo>>>) =>
  (ctx.usuario.debeCambiarClave && !ctx.suplantadoPor) || debeActivarMfa(ctx.usuario, ctx.rol, !!ctx.suplantadoPor);

/** Contexto activo exigiendo uno de los roles dados; sin sesión → /ingresar, sin rol → 404. */
export async function exigirContexto(roles?: readonly string[]) {
  const ctx = await contextoActivo();
  if (!ctx) {
    // Un superadmin sin centro activo vive en /plataforma.
    if (await sesionDeCentroSuspendido()) redirect("/suspendido");
    const sesion = await obtenerSesion();
    redirect(sesion?.user.role === "admin" ? "/plataforma" : "/ingresar");
  }
  // Clave temporal o MFA obligatorio sin activar: nada funciona hasta completar el onboarding de /bienvenida.
  // Una suplantación no pasa por el onboarding del titular (el superadmin no puede completarlo por él).
  if (faltaBienvenida(ctx)) redirect("/bienvenida");
  if (roles && !roles.includes(ctx.rol)) notFound();
  return ctx;
}

/** Solo superadmin de la plataforma (user.role "admin"); sin sesión → /ingresar, otro usuario → 404. Una suplantación nunca opera la plataforma. */
export async function exigirSuperadmin() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/ingresar");
  if (sesion.user.role !== "admin" || sesion.session.impersonatedBy) notFound();
  if (sesion.user.debeCambiarClave || debeActivarMfa(sesion.user, null, false)) redirect("/bienvenida");
  return sesion.user;
}

/** Un módulo deshabilitado para el tipo del centro no existe: ocultarlo en el menú no basta, las acciones y rutas API también deben negarse. */
export const modulosHabilitadoEnCentro = async (organizationId: string, modulo: Modulo) => moduloHabilitado(await tipoDeCentro(organizationId), modulo);

/** Páginas y server actions: 404 si el módulo está deshabilitado en el centro del contexto (incluye al superadmin suplantando: sigue las reglas del centro). */
export async function exigirModulo(ctx: { organizationId: string }, modulo: Modulo) {
  if (!(await modulosHabilitadoEnCentro(ctx.organizationId, modulo))) notFound();
}

/** Rutas /api: Response 404 si el módulo está deshabilitado; null si puede seguir. */
export async function respuestaSinModulo(ctx: { organizationId: string }, modulo: Modulo): Promise<Response | null> {
  return (await modulosHabilitadoEnCentro(ctx.organizationId, modulo)) ? null : new Response(null, { status: 404 });
}

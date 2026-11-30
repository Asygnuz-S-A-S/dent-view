"use server";

import { prisma } from "@dent-view/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { enmascararCorreo, motivoNoQuitarAdminCentro } from "@/lib/plataforma";
import { asignarClaveTemporal, crearUsuarioConClave, restablecerSegundoFactor } from "@/lib/plataforma-servidor";
import { registrarEvento } from "@/lib/eventos";
import { exigirSuperadmin } from "@/lib/sesion";
import { asegurarMembresia } from "@/lib/usuarios";

type R = { ok: true; clave?: string; correo?: string; aviso?: string } | { ok: false; error: string };
const ROLES = ["admin_tenant", "recepcion", "especialista", "doctor_remitente"] as const;
const id = z.string().trim().min(1).max(64);
const refresco = (orgId: string) => { revalidatePath(`/plataforma/centros/${orgId}`); revalidatePath("/plataforma/centros"); revalidatePath("/plataforma"); revalidatePath("/plataforma/auditoria"); };
const invalido = (e: z.ZodError): R => ({ ok: false, error: e.issues[0]?.message ?? "Datos no válidos" });

async function centro(organizationId: string) {
  return prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true, suspendidoEn: true } });
}

/** Miembro del centro que no es superadmin (a esos se les gestiona en /plataforma/superadmins). */
async function miembro(organizationId: string, userId: string) {
  const m = await prisma.member.findUnique({ where: { organizationId_userId: { organizationId, userId } }, include: { user: { select: { id: true, email: true, role: true } } } });
  return m && m.user.role !== "admin" ? m : null;
}

export async function editarNombreCentro(organizationId: string, nombre: unknown): Promise<R> {
  const su = await exigirSuperadmin();
  const p = z.object({ organizationId: id, nombre: z.string().trim().min(2, "Escribe el nombre del centro").max(80) }).safeParse({ organizationId, nombre });
  if (!p.success) return invalido(p.error);
  const { count } = await prisma.organization.updateMany({ where: { id: organizationId, NOT: { name: p.data.nombre } }, data: { name: p.data.nombre } });
  if (count === 0 && !(await centro(organizationId))) return { ok: false, error: "Centro no encontrado" };
  if (count === 1) await registrarEvento({ organizationId, tipo: "plataforma.centro_editado", actorId: su.id, detalle: { campo: "nombre" } });
  refresco(organizationId);
  return { ok: true };
}

export async function suspenderCentro(organizationId: string, motivo: unknown): Promise<R> {
  const su = await exigirSuperadmin();
  const p = z.object({ organizationId: id, motivo: z.string().trim().min(3, "Escribe el motivo de la suspensión").max(300) }).safeParse({ organizationId, motivo });
  if (!p.success) return invalido(p.error);
  if (!(await centro(organizationId))) return { ok: false, error: "Centro no encontrado" };
  // Condicionado a "no suspendido": dos clics seguidos registran un solo evento.
  const { count } = await prisma.organization.updateMany({ where: { id: organizationId, suspendidoEn: null }, data: { suspendidoEn: new Date(), suspendidoMotivo: p.data.motivo } });
  if (count === 1) await registrarEvento({ organizationId, tipo: "plataforma.centro_suspendido", actorId: su.id, detalle: { motivo: p.data.motivo } });
  refresco(organizationId);
  return { ok: true };
}

export async function reactivarCentro(organizationId: string): Promise<R> {
  const su = await exigirSuperadmin();
  const p = id.safeParse(organizationId);
  if (!p.success) return { ok: false, error: "Centro no válido" };
  if (!(await centro(organizationId))) return { ok: false, error: "Centro no encontrado" };
  const { count } = await prisma.organization.updateMany({ where: { id: organizationId, suspendidoEn: { not: null } }, data: { suspendidoEn: null, suspendidoMotivo: null } });
  if (count === 1) await registrarEvento({ organizationId, tipo: "plataforma.centro_reactivado", actorId: su.id });
  refresco(organizationId);
  return { ok: true };
}

/** Asigna admin_tenant a un usuario existente (por correo) o crea uno nuevo con clave temporal mostrada una sola vez. */
export async function agregarAdminCentro(entrada: { organizationId: string; correo: string; nombre?: string }): Promise<R> {
  const su = await exigirSuperadmin();
  const p = z.object({ organizationId: id, correo: z.string().trim().toLowerCase().email("Correo no válido").max(160), nombre: z.string().trim().max(80).optional() }).safeParse(entrada);
  if (!p.success) return invalido(p.error);
  const { organizationId, correo, nombre } = p.data;
  if (!(await centro(organizationId))) return { ok: false, error: "Centro no encontrado" };
  const existente = await prisma.user.findUnique({ where: { email: correo }, select: { id: true, role: true } });
  if (existente) {
    if (existente.role === "admin") return { ok: false, error: "Ese correo es de un superadmin; no puede ser administrador de un centro" };
    const previo = await prisma.member.findUnique({ where: { organizationId_userId: { organizationId, userId: existente.id } }, select: { role: true } });
    if (previo?.role === "admin_tenant") return { ok: true, aviso: "Ya era administrador del centro" };
    await asegurarMembresia(organizationId, existente.id, "admin_tenant");
    await registrarEvento({ organizationId, tipo: "plataforma.admin_agregado", actorId: su.id, detalle: { usuarioId: existente.id, correo: enmascararCorreo(correo), existente: true, rolAnterior: previo?.role ?? null } });
    refresco(organizationId);
    return { ok: true, correo, aviso: "Se asignó el rol de administrador a la cuenta existente" };
  }
  if (!nombre || nombre.length < 2) return { ok: false, error: "Escribe el nombre: ese correo no tiene cuenta y se creará una" };
  const { usuario, clave } = await crearUsuarioConClave({ correo, nombre });
  await asegurarMembresia(organizationId, usuario.id, "admin_tenant");
  await registrarEvento({ organizationId, tipo: "plataforma.admin_agregado", actorId: su.id, detalle: { usuarioId: usuario.id, correo: enmascararCorreo(correo), existente: false } });
  refresco(organizationId);
  return { ok: true, clave, correo };
}

export async function restablecer2faMiembro(organizationId: string, userId: string): Promise<R> {
  const su = await exigirSuperadmin();
  const p = z.object({ organizationId: id, userId: id }).safeParse({ organizationId, userId });
  if (!p.success) return invalido(p.error);
  const m = await miembro(organizationId, userId);
  if (!m) return { ok: false, error: "Miembro no encontrado" };
  await restablecerSegundoFactor(userId);
  await registrarEvento({ organizationId, tipo: "plataforma.miembro_2fa_restablecido", actorId: su.id, detalle: { usuarioId: userId, correo: enmascararCorreo(m.user.email) } });
  refresco(organizationId);
  return { ok: true };
}

export async function claveTemporalMiembro(organizationId: string, userId: string): Promise<R> {
  const su = await exigirSuperadmin();
  const p = z.object({ organizationId: id, userId: id }).safeParse({ organizationId, userId });
  if (!p.success) return invalido(p.error);
  const m = await miembro(organizationId, userId);
  if (!m) return { ok: false, error: "Miembro no encontrado" };
  const clave = await asignarClaveTemporal(userId);
  await registrarEvento({ organizationId, tipo: "plataforma.miembro_clave_temporal", actorId: su.id, detalle: { usuarioId: userId, correo: enmascararCorreo(m.user.email) } });
  refresco(organizationId);
  return { ok: true, clave, correo: m.user.email };
}

/** Cambia el rol o (rolNuevo = null) quita al miembro. Con el centro bloqueado FOR UPDATE, dos cambios a la vez no pueden dejarlo sin administrador. */
async function cambiarMembresia(organizationId: string, userId: string, rolNuevo: string | null): Promise<R & { rolAnterior?: string }> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`;
    const m = await tx.member.findUnique({ where: { organizationId_userId: { organizationId, userId } }, include: { user: { select: { role: true } } } });
    if (!m || m.user.role === "admin") return { ok: false as const, error: "Miembro no encontrado" };
    if (m.role === rolNuevo) return { ok: true as const };
    const totalAdmins = await tx.member.count({ where: { organizationId, role: "admin_tenant" } });
    const motivo = motivoNoQuitarAdminCentro({ rolActual: m.role, rolNuevo, totalAdmins });
    if (motivo) return { ok: false as const, error: motivo };
    if (rolNuevo) await tx.member.updateMany({ where: { organizationId, userId, role: m.role }, data: { role: rolNuevo } });
    else await tx.member.deleteMany({ where: { organizationId, userId, role: m.role } });
    return { ok: true as const, rolAnterior: m.role };
  });
}

export async function cambiarRolMiembro(organizationId: string, userId: string, rol: unknown): Promise<R> {
  const su = await exigirSuperadmin();
  const p = z.object({ organizationId: id, userId: id, rol: z.enum(ROLES, "Rol no válido") }).safeParse({ organizationId, userId, rol });
  if (!p.success) return invalido(p.error);
  const r = await cambiarMembresia(organizationId, userId, p.data.rol);
  if (r.ok && r.rolAnterior) await registrarEvento({ organizationId, tipo: "plataforma.miembro_rol_cambiado", actorId: su.id, detalle: { usuarioId: userId, de: r.rolAnterior, a: p.data.rol } });
  refresco(organizationId);
  return r.ok ? { ok: true } : r;
}

export async function quitarMiembro(organizationId: string, userId: string): Promise<R> {
  const su = await exigirSuperadmin();
  const p = z.object({ organizationId: id, userId: id }).safeParse({ organizationId, userId });
  if (!p.success) return invalido(p.error);
  const r = await cambiarMembresia(organizationId, userId, null);
  if (r.ok && r.rolAnterior) await registrarEvento({ organizationId, tipo: "plataforma.miembro_quitado", actorId: su.id, detalle: { usuarioId: userId, rol: r.rolAnterior } });
  refresco(organizationId);
  return r.ok ? { ok: true } : r;
}

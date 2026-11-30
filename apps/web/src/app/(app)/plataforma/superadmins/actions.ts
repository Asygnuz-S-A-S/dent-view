"use server";

import { prisma } from "@dent-view/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { enmascararCorreo, motivoNoQuitarSuperadmin, motivoNoSobreSi } from "@/lib/plataforma";
import { asignarClaveTemporal, crearUsuarioConClave, restablecerSegundoFactor } from "@/lib/plataforma-servidor";
import { registrarEvento } from "@/lib/eventos";
import { exigirSuperadmin } from "@/lib/sesion";

type R = { ok: true; clave?: string; correo?: string } | { ok: false; error: string };
const id = z.string().trim().min(1).max(64);
const refresco = () => { revalidatePath("/plataforma/superadmins"); revalidatePath("/plataforma"); revalidatePath("/plataforma/auditoria"); };

async function superadmin(userId: string) {
  return prisma.user.findFirst({ where: { id: userId, role: "admin" }, select: { id: true, email: true } });
}

export async function crearSuperadmin(entrada: { nombre: string; correo: string }): Promise<R> {
  const su = await exigirSuperadmin();
  const p = z.object({ nombre: z.string().trim().min(2, "Escribe el nombre").max(80), correo: z.string().trim().toLowerCase().email("Correo no válido").max(160) }).safeParse(entrada);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  if (await prisma.user.findUnique({ where: { email: p.data.correo }, select: { id: true } })) return { ok: false, error: "Ya existe una cuenta con ese correo" };
  const { usuario, clave } = await crearUsuarioConClave({ ...p.data, role: "admin" });
  // La clave solo viaja en la respuesta: no se guarda en claro ni entra al evento.
  await registrarEvento({ organizationId: null, tipo: "plataforma.superadmin_creado", actorId: su.id, detalle: { usuarioId: usuario.id, correo: enmascararCorreo(p.data.correo) } });
  refresco();
  return { ok: true, clave, correo: usuario.email };
}

/** Con el candado de plataforma, dos bajas simultáneas no pueden dejar 0 superadmins. */
export async function quitarSuperadmin(userId: string): Promise<R> {
  const su = await exigirSuperadmin();
  const p = id.safeParse(userId);
  if (!p.success) return { ok: false, error: "Usuario no válido" };
  const r = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('plataforma:superadmins'))`;
    const objetivo = await tx.user.findFirst({ where: { id: userId, role: "admin" }, select: { id: true, email: true } });
    if (!objetivo) return { ok: true as const, hizo: false, correo: "" };
    const motivo = motivoNoQuitarSuperadmin({ actorId: su.id, objetivoId: userId, totalSuperadmins: await tx.user.count({ where: { role: "admin" } }) });
    if (motivo) return { ok: false as const, error: motivo };
    await tx.user.updateMany({ where: { id: userId, role: "admin" }, data: { role: null } });
    await tx.session.deleteMany({ where: { userId } });
    return { ok: true as const, hizo: true, correo: objetivo.email };
  });
  if (r.ok && r.hizo) await registrarEvento({ organizationId: null, tipo: "plataforma.superadmin_quitado", actorId: su.id, detalle: { usuarioId: userId, correo: enmascararCorreo(r.correo) } });
  refresco();
  return r.ok ? { ok: true } : r;
}

export async function restablecer2faSuperadmin(userId: string): Promise<R> {
  const su = await exigirSuperadmin();
  const objetivo = id.safeParse(userId).success ? await superadmin(userId) : null;
  if (!objetivo) return { ok: false, error: "Superadmin no encontrado" };
  const bloqueo = motivoNoSobreSi(su.id, userId);
  if (bloqueo) return { ok: false, error: bloqueo };
  await restablecerSegundoFactor(userId);
  await registrarEvento({ organizationId: null, tipo: "plataforma.superadmin_2fa_restablecido", actorId: su.id, detalle: { usuarioId: userId, correo: enmascararCorreo(objetivo.email) } });
  refresco();
  return { ok: true };
}

export async function claveTemporalSuperadmin(userId: string): Promise<R> {
  const su = await exigirSuperadmin();
  const objetivo = id.safeParse(userId).success ? await superadmin(userId) : null;
  if (!objetivo) return { ok: false, error: "Superadmin no encontrado" };
  const bloqueo = motivoNoSobreSi(su.id, userId);
  if (bloqueo) return { ok: false, error: bloqueo };
  const clave = await asignarClaveTemporal(userId);
  await registrarEvento({ organizationId: null, tipo: "plataforma.superadmin_clave_temporal", actorId: su.id, detalle: { usuarioId: userId, correo: enmascararCorreo(objetivo.email) } });
  refresco();
  return { ok: true, clave, correo: objetivo.email };
}

export async function cerrarSesionesSuperadmin(userId: string): Promise<R> {
  const su = await exigirSuperadmin();
  const objetivo = id.safeParse(userId).success ? await superadmin(userId) : null;
  if (!objetivo) return { ok: false, error: "Superadmin no encontrado" };
  const bloqueo = motivoNoSobreSi(su.id, userId);
  if (bloqueo) return { ok: false, error: bloqueo };
  const { count } = await prisma.session.deleteMany({ where: { userId } });
  if (count > 0) await registrarEvento({ organizationId: null, tipo: "plataforma.superadmin_sesiones_cerradas", actorId: su.id, detalle: { usuarioId: userId, sesiones: count } });
  refresco();
  return { ok: true };
}

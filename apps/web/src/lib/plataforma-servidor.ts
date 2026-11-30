import { randomUUID } from "node:crypto";
import { prisma } from "@dent-view/db";
import { auth } from "./auth";
import { generarClaveTemporal } from "./clave-temporal";

/** Crea el usuario (sin verificar, con clave temporal) y devuelve la clave en claro SOLO para mostrarla una vez; nunca se registra. */
export async function crearUsuarioConClave(a: { correo: string; nombre: string; role?: string }) {
  const ctx = await auth.$context;
  const id = randomUUID();
  const clave = generarClaveTemporal();
  const usuario = await prisma.user.create({
    data: {
      id, email: a.correo.trim().toLowerCase(), name: a.nombre.trim(), emailVerified: true, debeCambiarClave: true, role: a.role ?? null,
      // Better Auth exige accountId = userId en cuentas "credential".
      accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await ctx.password.hash(clave) } },
    },
  });
  return { usuario, clave };
}

/** Nueva clave temporal: obliga a cambiarla en el siguiente ingreso y cierra todas las sesiones de la persona. */
export async function asignarClaveTemporal(userId: string) {
  const ctx = await auth.$context;
  const clave = generarClaveTemporal();
  const password = await ctx.password.hash(clave);
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.account.updateMany({ where: { userId, providerId: "credential" }, data: { password } });
    if (count === 0) await tx.account.create({ data: { id: randomUUID(), providerId: "credential", accountId: userId, userId, password } });
    await tx.user.update({ where: { id: userId }, data: { debeCambiarClave: true } });
    await tx.session.deleteMany({ where: { userId } });
  });
  return clave;
}

/** Quita el segundo factor (la persona vuelve a enrolarlo en su próximo ingreso) y cierra sus sesiones. */
export async function restablecerSegundoFactor(userId: string) {
  await prisma.$transaction([
    prisma.twoFactor.deleteMany({ where: { userId } }),
    prisma.user.update({ where: { id: userId }, data: { twoFactorEnabled: false } }),
    prisma.session.deleteMany({ where: { userId } }),
  ]);
}

/** Último movimiento de sesión propia (sin suplantaciones) por usuario; solo hay dato mientras la sesión exista. */
export async function ultimoAcceso(userIds: string[]): Promise<Map<string, Date>> {
  if (userIds.length === 0) return new Map();
  const filas = await prisma.session.groupBy({ by: ["userId"], where: { userId: { in: userIds }, impersonatedBy: null }, _max: { updatedAt: true } });
  return new Map(filas.flatMap((f) => (f._max.updatedAt ? [[f.userId, f._max.updatedAt] as const] : [])));
}

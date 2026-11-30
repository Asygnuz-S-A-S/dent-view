import { prisma } from "@dent-view/db";

/** true si el centro está suspendido por la plataforma; lo usan las rutas públicas de pacientes (resultados, valoración, presupuesto). */
export async function centroSuspendido(organizationId: string): Promise<boolean> {
  const o = await prisma.organization.findUnique({ where: { id: organizationId }, select: { suspendidoEn: true } });
  return !!o?.suspendidoEn;
}

export const MENSAJE_NO_DISPONIBLE = "Este enlace no está disponible por el momento. Contacta al centro.";

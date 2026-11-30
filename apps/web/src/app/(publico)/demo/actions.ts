"use server";

import { prisma } from "@dent-view/db";
import { limitarIp } from "@/lib/entrega";
import { avisarSolicitudDemo } from "@/lib/solicitud-demo-aviso";
import { esBot, validarSolicitud, VERSION_AVISO } from "@/lib/solicitud-demo";
import type { Campo } from "@/lib/solicitud-demo-campos";
import { truncarIp } from "@/lib/valoraciones";
import { ipCliente } from "@/lib/valoraciones-servidor";

export type EstadoDemo = { estado: "inicial" | "ok" | "error" | "espera"; errores?: Partial<Record<Campo, string>>; valores?: Partial<Record<Campo, string>> };

// Freno de ráfagas por IP (memoria del proceso) y tope por hora contando filas (sirve con varias réplicas).
const porIp = new Map<string, number[]>();
const MAX_POR_HORA = 5;

export async function enviarSolicitud(_prev: EstadoDemo, fd: FormData): Promise<EstadoDemo> {
  const ip = await ipCliente();
  if (!limitarIp(porIp, ip, Date.now(), 30, 10 * 60_000)) return { estado: "espera" };
  if (esBot(fd)) return { estado: "ok" };
  const v = validarSolicitud(fd);
  if (!v.ok) return { estado: "error", errores: v.errores, valores: v.valores };

  const ipTruncada = truncarIp(ip);
  if (await prisma.solicitudDemo.count({ where: { ipTruncada, creadoEn: { gte: new Date(Date.now() - 3_600_000) } } }) >= MAX_POR_HORA) return { estado: "espera" };
  const { consentimiento: _c, ...datos } = v.datos;
  const fila = await prisma.solicitudDemo.create({ data: { ...datos, consentimientoEn: new Date(), versionAviso: VERSION_AVISO, ipTruncada }, select: { id: true } });
  void avisarSolicitudDemo(fila.id);
  return { estado: "ok" };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cambiarEstadoCita, guardarCitaEnCentro, esquemaCita } from "@/lib/agenda-servicio";
import { CITA_ACTIVA } from "@/lib/crm";
import { CLINICOS } from "@/lib/roles";
import { exigirContexto } from "@/lib/sesion";

export async function guardarCita(entrada: z.input<typeof esquemaCita>): Promise<{ error?: string }> {
  const ctx = await exigirContexto(CLINICOS);
  const r = esquemaCita.safeParse(entrada);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "Datos inválidos" };
  const res = await guardarCitaEnCentro({ organizationId: ctx.organizationId, actorId: ctx.usuario.id, datos: r.data });
  if ("error" in res) return res;
  revalidatePath("/agenda");
  revalidatePath("/ordenes");
  revalidatePath("/crm", "layout");
  return {};
}

async function cambiar(citaId: string, estado: "LLEGO" | "ATENDIDA" | "NO_ASISTIO" | "CANCELADA", desde: readonly string[], errorDesde: string) {
  const ctx = await exigirContexto(CLINICOS);
  const r = await cambiarEstadoCita({ organizationId: ctx.organizationId, actorId: ctx.usuario.id, citaId, estado, desde, errorDesde });
  if (!r.error) {
    revalidatePath("/agenda");
    revalidatePath("/crm", "layout");
  }
  return r;
}

/** Botón rápido "Llegó": solo desde Programada o Confirmada. */
export async function marcarLlegada(citaId: string): Promise<{ error?: string }> {
  return cambiar(citaId, "LLEGO", ["PROGRAMADA", "CONFIRMADA"], "La cita ya no está pendiente de llegada");
}

/** «¿Asistieron?»: cierra una cita que seguía abierta. */
export async function marcarAsistencia(citaId: string, estado: "ATENDIDA" | "NO_ASISTIO" | "CANCELADA"): Promise<{ error?: string }> {
  if (!z.enum(["ATENDIDA", "NO_ASISTIO", "CANCELADA"]).safeParse(estado).success) return { error: "Datos inválidos" };
  return cambiar(citaId, estado, CITA_ACTIVA, "Esta cita ya estaba cerrada");
}

"use server";

import { prisma } from "@dent-view/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ES_RAYOS_X } from "@/lib/cumplimiento";
import { registrarEvento } from "@/lib/eventos";
import { ADMIN } from "@/lib/roles";
import { exigirContexto } from "@/lib/sesion";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";

type R = { error?: string };

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida");
const esquema = z.object({
  id: z.string().min(1).optional(),
  tipo: z.enum(["LICENCIA_RAYOS_X", "HABILITACION_REPS", "DOSIMETRIA", "CONTROL_CALIDAD"]),
  numero: z.string().trim().min(1, "Indica el número").max(60, "El número es muy largo"),
  entidad: z.string().trim().max(120, "La entidad es muy larga").optional(),
  categoria: z.enum(["I", "II"]).optional(),
  fechaExpedicion: fecha.optional().or(z.literal("")),
  fechaVencimiento: fecha,
  notas: z.string().trim().max(500, "Las notas son muy largas").optional(),
}).superRefine((d, ctx) => {
  if (d.tipo === "LICENCIA_RAYOS_X" && !d.categoria) ctx.addIssue({ code: "custom", message: "Elige la categoría (I o II)", path: ["categoria"] });
  if (d.tipo !== "LICENCIA_RAYOS_X" && d.categoria) ctx.addIssue({ code: "custom", message: "La categoría es solo para la licencia de rayos X", path: ["categoria"] });
  if (d.fechaExpedicion && d.fechaVencimiento < d.fechaExpedicion) ctx.addIssue({ code: "custom", message: "El vencimiento no puede ser anterior a la expedición", path: ["fechaVencimiento"] });
});

const dia = (s: string) => new Date(`${s}T00:00:00Z`);

/** Crea o edita una obligación del centro del admin. El centro sale de la sesión, nunca de la entrada. */
export async function guardarObligacion(entrada: z.input<typeof esquema>): Promise<R> {
  const ctx = await exigirContexto(ADMIN);
  const r = esquema.safeParse(entrada);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "Datos inválidos" };
  const d = r.data;
  if (ES_RAYOS_X(d.tipo) && (await tipoDeCentro(ctx.organizationId)) === "LABORATORIO_DENTAL") return { error: "No aplica a un laboratorio dental" };
  if (d.id) {
    const actual = await prisma.obligacionCentro.findFirst({ where: { id: d.id, organizationId: ctx.organizationId }, select: { tipo: true } });
    if (!actual) return { error: "Obligación no encontrada" };
    if (actual.tipo !== d.tipo) return { error: "No se puede cambiar el tipo de una obligación" };
  }
  const datos = {
    numero: d.numero, entidad: d.entidad || null, categoria: d.categoria ?? null,
    fechaExpedicion: d.fechaExpedicion ? dia(d.fechaExpedicion) : null, fechaVencimiento: dia(d.fechaVencimiento), notas: d.notas || null,
  };
  try {
    await prisma.$transaction(async (tx) => {
      const o = d.id
        ? await tx.obligacionCentro.update({ where: { id: d.id }, data: datos })
        : await tx.obligacionCentro.create({ data: { ...datos, tipo: d.tipo, organizationId: ctx.organizationId, creadoPorId: ctx.usuario.id } });
      await registrarEvento({
        organizationId: ctx.organizationId, actorId: ctx.usuario.id, tipo: d.id ? "cumplimiento.obligacion_actualizada" : "cumplimiento.obligacion_creada",
        detalle: { obligacionId: o.id, tipo: d.tipo, fechaVencimiento: d.fechaVencimiento },
      }, tx);
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { error: "Ya registraste esa obligación con ese número" };
    throw e;
  }
  revalidatePath("/cumplimiento");
  revalidatePath("/inicio");
  return {};
}

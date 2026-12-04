"use server";
// Convenio por volumen (beneficio comercial al cliente que compra). Solo admin_tenant; todo filtra por centro y audita solo ids y montos.

import { prisma } from "@dent-view/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cerrarLiquidacionBeneficio } from "@/lib/convenio-beneficio-servidor";
import { PAGADORES_SIN_BENEFICIO } from "@/lib/convenio-beneficio";
import { registrarEvento } from "@/lib/eventos";
import { ADMIN } from "@/lib/roles";
import { exigirContexto } from "@/lib/sesion";

const tipo = z.enum(["PORCENTAJE", "VALOR_FIJO"]);
const fecha = z.preprocess((v) => (v === "" || v == null ? null : v), z.iso.date().nullable());
const valorOk = (t: "PORCENTAJE" | "VALOR_FIJO", v: number) => (t === "PORCENTAJE" ? v > 0 && v <= 100 : Number.isInteger(v) && v >= 1 && v <= 100_000_000);

const esquema = z
  .object({
    convenioId: z.string().min(1),
    activo: z.boolean(),
    doctorId: z.string().nullish(),
    tipo,
    valor: z.number(),
    entrega: z.enum(["DESCUENTO_EN_FACTURA", "SALDO_A_FAVOR"]),
    vigenteDesde: fecha,
    vigenteHasta: fecha,
    topeMensual: z.number().int().min(1).max(2_000_000_000).nullish(),
    tramos: z.array(z.object({ desde: z.number().int().min(2).max(100_000), valor: z.number() })).max(10),
    servicios: z.array(z.object({ servicioId: z.string().min(1), tipo, valor: z.number() })).max(200),
  })
  .refine((d) => valorOk(d.tipo, d.valor), { message: "El valor base no es válido (porcentaje entre 0 y 100, o pesos enteros por estudio)" })
  .refine((d) => d.tramos.every((t) => valorOk(d.tipo, t.valor)), { message: "Algún tramo tiene un valor no válido" })
  .refine((d) => new Set(d.tramos.map((t) => t.desde)).size === d.tramos.length, { message: "Hay tramos repetidos" })
  .refine((d) => d.servicios.every((s) => valorOk(s.tipo, s.valor)), { message: "Alguna excepción por servicio tiene un valor no válido" })
  .refine((d) => new Set(d.servicios.map((s) => s.servicioId)).size === d.servicios.length, { message: "Hay servicios repetidos en las excepciones" })
  .refine((d) => !d.vigenteDesde || !d.vigenteHasta || d.vigenteDesde <= d.vigenteHasta, { message: "La vigencia termina antes de empezar" });

/** Crea o actualiza la configuración del beneficio de un convenio. Cada cambio sube la versión; lo ya generado conserva su regla congelada. */
export async function guardarBeneficio(entrada: z.input<typeof esquema>): Promise<{ error?: string; version?: number }> {
  const ctx = await exigirContexto(ADMIN);
  const r = esquema.safeParse(entrada);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "Datos inválidos" };
  const d = r.data;
  const org = ctx.organizationId;
  const convenio = await prisma.convenio.findFirst({ where: { id: d.convenioId, organizationId: org }, select: { id: true, tipoPagador: true } });
  if (!convenio) return { error: "Convenio no encontrado" };
  if (convenio.tipoPagador && (PAGADORES_SIN_BENEFICIO as readonly string[]).includes(convenio.tipoPagador)) return { error: "El beneficio por volumen es para doctores o consultorios que compran los servicios, no para aseguradoras o EPS" };
  const doctorId = d.doctorId || null;
  if (doctorId) {
    if ((await prisma.member.findUnique({ where: { organizationId_userId: { organizationId: org, userId: doctorId } } }))?.role !== "doctor_remitente") return { error: "Doctor remitente no válido" };
    if (await prisma.convenioBeneficio.findFirst({ where: { organizationId: org, doctorId, convenioId: { not: d.convenioId } }, select: { id: true } })) return { error: "Ese doctor ya tiene su beneficio en otro convenio" };
  }
  if (d.servicios.length) {
    const ids = d.servicios.map((s) => s.servicioId);
    if ((await prisma.servicio.count({ where: { organizationId: org, id: { in: ids } } })) !== ids.length) return { error: "Algún servicio no existe" };
  }
  const datos = {
    doctorId, activo: d.activo, tipo: d.tipo, valor: d.valor, entrega: d.entrega, topeMensual: d.topeMensual ?? null,
    vigenteDesde: d.vigenteDesde ? new Date(d.vigenteDesde) : null, vigenteHasta: d.vigenteHasta ? new Date(d.vigenteHasta) : null,
    tramos: [...d.tramos].sort((a, b) => a.desde - b.desde),
  };
  try {
    const version = await prisma.$transaction(async (tx) => {
      const actual = await tx.convenioBeneficio.findFirst({ where: { organizationId: org, convenioId: d.convenioId } });
      const version = (actual?.version ?? 0) + 1;
      const id = actual
        ? (await tx.convenioBeneficio.updateMany({ where: { id: actual.id, organizationId: org, version: actual.version }, data: { ...datos, version } })).count === 1
          ? actual.id
          : null
        : (await tx.convenioBeneficio.create({ data: { ...datos, organizationId: org, convenioId: d.convenioId, version } })).id;
      if (!id) throw new Error("CONFLICTO");
      await tx.reglaBeneficioServicio.deleteMany({ where: { beneficioId: id } });
      if (d.servicios.length) await tx.reglaBeneficioServicio.createMany({ data: d.servicios.map((s) => ({ beneficioId: id, servicioId: s.servicioId, tipo: s.tipo, valor: s.valor })) });
      await registrarEvento({ organizationId: org, actorId: ctx.usuario.id, tipo: "convenio.beneficio_configurado", detalle: { convenioId: d.convenioId, version, activo: d.activo, tipo: d.tipo, valor: d.valor, entrega: d.entrega } }, tx);
      return version;
    });
    revalidatePath("/convenios");
    revalidatePath(`/convenios/${d.convenioId}`);
    revalidatePath("/convenios/beneficios");
    return { version };
  } catch (e) {
    if (e instanceof Error && e.message === "CONFLICTO") return { error: "Otro administrador cambió esta configuración; recarga e intenta de nuevo" };
    if ((e as { code?: string }).code === "P2002") return { error: "Otro administrador creó la configuración; recarga e intenta de nuevo" };
    throw e;
  }
}

const revalidar = (convenioId: string) => {
  revalidatePath("/convenios/beneficios");
  revalidatePath(`/convenios/beneficios/${convenioId}`);
};

/** Cierra la liquidación del mes: sus movimientos pasan a LIQUIDADO y, si el convenio entrega saldo a favor, el saldo queda disponible. */
export async function cerrarLiquidacion(liquidacionId: string): Promise<{ error?: string }> {
  const ctx = await exigirContexto(ADMIN);
  const org = ctx.organizationId;
  const l = await prisma.liquidacionBeneficio.findFirst({ where: { id: liquidacionId, organizationId: org }, select: { convenioId: true } });
  if (!l) return { error: "Liquidación no encontrada" };
  const error = await prisma.$transaction((tx) => cerrarLiquidacionBeneficio(tx, { organizationId: org, liquidacionId, actorId: ctx.usuario.id }));
  if (error) return { error };
  revalidar(l.convenioId);
  return {};
}

/** Notas y responsable de seguimiento de una liquidación (se puede editar también cerrada: no toca los valores). */
export async function guardarSeguimientoLiquidacion(liquidacionId: string, entrada: { responsableId: string; notas: string }): Promise<{ error?: string }> {
  const ctx = await exigirContexto(ADMIN);
  const org = ctx.organizationId;
  const r = z.object({ responsableId: z.string().max(40), notas: z.string().trim().max(2000) }).safeParse(entrada);
  if (!r.success) return { error: "Datos inválidos" };
  if (r.data.responsableId && !(await prisma.member.findFirst({ where: { organizationId: org, userId: r.data.responsableId, role: { in: ["admin_tenant", "recepcion"] } }, select: { id: true } }))) return { error: "Responsable no válido" };
  const { count } = await prisma.liquidacionBeneficio.updateMany({ where: { id: liquidacionId, organizationId: org }, data: { responsableId: r.data.responsableId || null, notas: r.data.notas || null } });
  if (!count) return { error: "Liquidación no encontrada" };
  const l = await prisma.liquidacionBeneficio.findFirstOrThrow({ where: { id: liquidacionId, organizationId: org }, select: { convenioId: true } });
  await registrarEvento({ organizationId: org, actorId: ctx.usuario.id, tipo: "convenio.liquidacion_seguimiento", detalle: { convenioId: l.convenioId, liquidacionId, responsableId: r.data.responsableId || null } });
  revalidar(l.convenioId);
  return {};
}

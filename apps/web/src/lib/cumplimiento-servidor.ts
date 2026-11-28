import { prisma } from "@dent-view/db";
import { evaluarCumplimiento } from "./cumplimiento";
import { tipoDeCentro } from "./tipo-centro-servidor";

/** Lee lo que el centro ya tiene y devuelve las filas del tablero (solo datos de la organización dada). */
export async function cargarCumplimiento(organizationId: string) {
  const [tipoCentro, facturacion, conexionesFe, obligaciones, solicitudesAbiertas] = await Promise.all([
    tipoDeCentro(organizationId),
    prisma.configFacturacion.findUnique({ where: { organizationId }, select: { generaRips: true, emiteFev: true, codigoPrestador: true } }),
    prisma.conexionFE.findMany({ where: { organizationId }, select: { proveedor: true, modo: true, activa: true } }),
    prisma.obligacionCentro.findMany({ where: { organizationId }, orderBy: { fechaVencimiento: "asc" } }),
    prisma.solicitudTitular.findMany({ where: { organizationId, estado: { in: ["RECIBIDA", "EN_TRAMITE"] } }, select: { venceEn: true } }),
  ]);
  return evaluarCumplimiento({ tipoCentro, facturacion, conexionesFe, obligaciones, solicitudesAbiertas, ahora: new Date() });
}

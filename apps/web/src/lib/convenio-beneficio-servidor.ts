// Convenio por volumen: persistencia del libro de beneficios. Todo recibe la transacción del llamador (pago, anulación, factura) y filtra por organizationId.
// El beneficio es un descuento comercial al cliente que COMPRA y paga; no es comisión ni pago por remitir pacientes.
import type { prisma } from "@dent-view/db";
import { registrarEvento } from "@/lib/eventos";
import {
  basesPagadas, calcularBeneficios, diaBogota, estadosTrasAplicar, mesBogota, mesSiguiente, repartirDescuento, saldoUsable, totalesBeneficio,
  type ReglaBeneficio, type Tramo,
} from "@/lib/convenio-beneficio";
import { estadoTrasPago, numeroFactura, saldo } from "@/lib/facturacion";

export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type Config = NonNullable<Awaited<ReturnType<Tx["convenioBeneficio"]["findFirst"]>>> & { reglasServicio: { servicioId: string; tipo: "PORCENTAJE" | "VALOR_FIJO"; valor: unknown }[] };

const dia = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

export const reglaDeConfig = (c: Config): ReglaBeneficio => ({
  version: c.version, tipo: c.tipo, valor: Number(c.valor), entrega: c.entrega, vigenteDesde: dia(c.vigenteDesde), vigenteHasta: dia(c.vigenteHasta), topeMensual: c.topeMensual,
  tramos: ((c.tramos as Tramo[] | null) ?? []).map((t) => ({ desde: Number(t.desde), valor: Number(t.valor) })),
  servicios: Object.fromEntries(c.reglasServicio.map((r) => [r.servicioId, { tipo: r.tipo, valor: Number(r.valor) }])),
});

/** Liquidación del mes; si ya está cerrada, la del primer mes siguiente abierto (un cierre no recibe movimientos tardíos). */
export async function liquidacionAbierta(tx: Tx, org: string, convenioId: string, mes: string) {
  for (let i = 0, m = mes; i < 36; i++, m = mesSiguiente(m)) {
    await tx.liquidacionBeneficio.createMany({ data: [{ organizationId: org, convenioId, mes: m }], skipDuplicates: true });
    const l = await tx.liquidacionBeneficio.findFirstOrThrow({ where: { organizationId: org, convenioId, mes: m } });
    if (l.estado === "ABIERTA") return l;
  }
  throw new Error("Sin liquidación abierta");
}

/** Totales del convenio (libro completo). */
export async function totalesConvenio(db: Tx | typeof prisma, org: string, convenioId: string) {
  const [movs, apls] = await Promise.all([
    db.movimientoBeneficio.findMany({ where: { organizationId: org, convenioId }, select: { mes: true, tipo: true, estado: true, beneficio: true, liquidacion: { select: { estado: true } } } }),
    db.aplicacionBeneficio.findMany({ where: { organizationId: org, convenioId }, select: { valor: true, revertidaEn: true } }),
  ]);
  return totalesBeneficio(
    movs.map((m) => ({ mes: m.mes, tipo: m.tipo, estado: m.estado, beneficio: m.beneficio, liquidacionCerrada: m.liquidacion.estado === "CERRADA" })),
    apls.map((a) => ({ valor: a.valor, revertida: !!a.revertidaEn })),
  );
}

/** Reasigna LIQUIDADO/APLICADO según lo aplicado vigente (primero entrado, primero aplicado). */
async function recalcularAplicados(tx: Tx, org: string, convenioId: string) {
  const [liquidados, apls] = await Promise.all([
    tx.movimientoBeneficio.findMany({ where: { organizationId: org, convenioId, tipo: "BENEFICIO", estado: { in: ["LIQUIDADO", "APLICADO"] } }, orderBy: [{ fechaPago: "asc" }, { creadoEn: "asc" }], select: { id: true, beneficio: true, estado: true } }),
    tx.aplicacionBeneficio.aggregate({ where: { organizationId: org, convenioId, revertidaEn: null }, _sum: { valor: true } }),
  ]);
  const nuevo = estadosTrasAplicar(liquidados, apls._sum.valor ?? 0);
  for (const estado of ["LIQUIDADO", "APLICADO"] as const) {
    const ids = liquidados.filter((m) => m.estado !== estado && nuevo.get(m.id) === estado).map((m) => m.id);
    if (ids.length) await tx.movimientoBeneficio.updateMany({ where: { organizationId: org, id: { in: ids } }, data: { estado } });
  }
}

/**
 * Deja el libro de beneficios de una factura en el estado que le corresponde (idempotente; llamar tras cualquier cambio de pagos o de estado):
 * - cuenta PAGADA del pagador con convenio activo y sin movimientos vigentes -> genera un movimiento por servicio pagado;
 * - cuenta que ya no está pagada (pago anulado, cuenta anulada) o convenio apagado con movimientos vigentes -> los reversa con un asiento contrario.
 * `ahora` solo lo usa la demo para fechar pagos pasados.
 */
export async function sincronizarBeneficiosFactura(tx: Tx, e: { organizationId: string; facturaId: string; actorId?: string | null; ahora?: Date }) {
  const org = e.organizationId;
  await tx.$queryRaw`SELECT id FROM "Factura" WHERE id = ${e.facturaId} AND "organizationId" = ${org} FOR UPDATE`;
  const f = await tx.factura.findFirst({ where: { id: e.facturaId, organizationId: org }, include: { items: true, pagos: { where: { anuladoEn: null } } } });
  if (!f) return;
  const donde = [...(f.convenioId ? [{ convenioId: f.convenioId }] : []), ...(f.responsable === "DOCTOR" && f.responsableId ? [{ doctorId: f.responsableId }] : [])];
  const existentes = await tx.movimientoBeneficio.findMany({ where: { organizationId: org, facturaId: f.id, tipo: "BENEFICIO", estado: { not: "REVERSADO" } }, include: { liquidacion: { select: { estado: true } } } });
  const config = donde.length ? await tx.convenioBeneficio.findFirst({ where: { organizationId: org, OR: donde }, include: { reglasServicio: true } }) : null;
  if (!config && !existentes.length) return;
  const ahora = e.ahora ?? new Date();
  const convenioId = config?.convenioId ?? existentes[0]!.convenioId;
  const debeTener = !!config?.activo && f.estado === "PAGADA";

  if (!debeTener) {
    if (!existentes.length) return;
    let total = 0;
    for (const m of existentes) {
      // Condicionado: dos reprocesos simultáneos no reversan dos veces.
      const { count } = await tx.movimientoBeneficio.updateMany({ where: { id: m.id, organizationId: org, estado: { not: "REVERSADO" } }, data: { estado: "REVERSADO" } });
      if (!count) continue;
      const liq = m.liquidacion.estado === "ABIERTA" ? { id: m.liquidacionId, mes: m.mes } : await liquidacionAbierta(tx, org, convenioId, mesBogota(ahora));
      await tx.movimientoBeneficio.create({
        data: { organizationId: org, convenioId, liquidacionId: liq.id, mes: liq.mes, tipo: "REVERSA", estado: "GENERADO", facturaId: f.id, facturaItemId: m.facturaItemId, pacienteId: m.pacienteId, ordenId: m.ordenId, servicioId: m.servicioId, servicioNombre: m.servicioNombre, cantidad: m.cantidad, valorServicio: m.valorServicio, beneficio: -m.beneficio, regla: m.regla ?? {}, reversaDeId: m.id, fechaPago: ahora, creadoPorId: e.actorId ?? null },
      });
      total += m.beneficio;
    }
    if (total > 0) await registrarEvento({ organizationId: org, pacienteId: f.pacienteId, actorId: e.actorId, tipo: "convenio.beneficio_reversado", detalle: { convenioId, facturaId: f.id, factura: numeroFactura(f.numero), valor: total } }, tx);
    await recalcularAplicados(tx, org, convenioId);
    return;
  }
  if (existentes.length) return; // ya generado: reprocesar no duplica

  await tx.$queryRaw`SELECT id FROM "Convenio" WHERE id = ${convenioId} AND "organizationId" = ${org} FOR UPDATE`;
  const regla = reglaDeConfig(config as Config);
  const fechaPago = diaBogota(ahora);
  const liq = await liquidacionAbierta(tx, org, convenioId, mesBogota(ahora));
  const vigentes = await tx.movimientoBeneficio.aggregate({ where: { organizationId: org, convenioId, mes: liq.mes, tipo: "BENEFICIO", estado: { not: "REVERSADO" } }, _sum: { cantidad: true, beneficio: true } });
  const items = f.items.map((i) => ({ i, neto: i.cantidad * i.valorUnitario - i.descuento }));
  const pagadoEfectivo = f.pagos.filter((p) => p.medio !== "SALDO_CONVENIO").reduce((t, p) => t + p.valor, 0);
  const bases = basesPagadas(items.map((x) => ({ id: x.i.id, neto: x.neto })), pagadoEfectivo, f.total);
  const lineas = calcularBeneficios(
    regla,
    items.map((x) => ({ facturaItemId: x.i.id, servicioId: x.i.servicioId, descripcion: x.i.descripcion, cantidad: x.i.cantidad, base: bases.get(x.i.id) ?? 0 })),
    { fechaPago, volumenMes: vigentes._sum.cantidad ?? 0, usadoMes: vigentes._sum.beneficio ?? 0 },
  );
  if (!lineas.length) return;
  const orden = f.ordenId;
  await tx.movimientoBeneficio.createMany({
    data: lineas.map((l) => ({ organizationId: e.organizationId, convenioId, liquidacionId: liq.id, mes: liq.mes, tipo: "BENEFICIO" as const, estado: "GENERADO" as const, facturaId: f.id, facturaItemId: l.facturaItemId, pacienteId: f.pacienteId, ordenId: orden, servicioId: l.servicioId, servicioNombre: l.descripcion, cantidad: l.cantidad, valorServicio: l.base, beneficio: l.beneficio, regla: l.regla, fechaPago: ahora, creadoPorId: e.actorId ?? null })),
  });
  await registrarEvento({ organizationId: org, pacienteId: f.pacienteId, actorId: e.actorId, tipo: "convenio.beneficio_generado", detalle: { convenioId, facturaId: f.id, factura: numeroFactura(f.numero), movimientos: lineas.length, valor: lineas.reduce((t, l) => t + l.beneficio, 0) } }, tx);
}

/** Saldo del convenio usado como medio de pago en una cuenta abierta (SALDO_A_FAVOR). Devuelve un error o null. */
export async function aplicarSaldoComoPago(tx: Tx, e: { organizationId: string; facturaId: string; actorId: string | null }): Promise<string | null> {
  const org = e.organizationId;
  await tx.$queryRaw`SELECT id FROM "Factura" WHERE id = ${e.facturaId} AND "organizationId" = ${org} FOR UPDATE`;
  const f = await tx.factura.findFirst({ where: { id: e.facturaId, organizationId: org }, include: { pagos: true } });
  if (!f) return "Cuenta de cobro no encontrada";
  if (f.estado !== "ABIERTA") return "La cuenta no está abierta";
  const donde = [...(f.convenioId ? [{ convenioId: f.convenioId }] : []), ...(f.responsable === "DOCTOR" && f.responsableId ? [{ doctorId: f.responsableId }] : [])];
  const config = donde.length ? await tx.convenioBeneficio.findFirst({ where: { organizationId: org, OR: donde } }) : null;
  if (!config) return "El pagador de la cuenta no tiene convenio con beneficio por volumen";
  if (config.entrega !== "SALDO_A_FAVOR") return "Este convenio entrega el beneficio como descuento en la factura";
  await tx.$queryRaw`SELECT id FROM "Convenio" WHERE id = ${config.convenioId} AND "organizationId" = ${org} FOR UPDATE`;
  const { disponible } = await totalesConvenio(tx, org, config.convenioId);
  const monto = saldoUsable(disponible, saldo(f.total, f.pagos));
  if (monto <= 0) return disponible <= 0 ? "El convenio no tiene saldo disponible" : "La cuenta no tiene saldo para aplicar";
  const pago = await tx.pago.create({ data: { facturaId: f.id, valor: monto, medio: "SALDO_CONVENIO", nota: "Saldo de convenio por volumen", registradoPorId: e.actorId } });
  await tx.aplicacionBeneficio.create({ data: { organizationId: org, convenioId: config.convenioId, facturaId: f.id, forma: "PAGO", pagoId: pago.id, valor: monto, creadoPorId: e.actorId } });
  const estado = estadoTrasPago(f.total, [...f.pagos, { valor: monto }]);
  if (estado !== f.estado) await tx.factura.update({ where: { id: f.id }, data: { estado } });
  await recalcularAplicados(tx, org, config.convenioId);
  await registrarEvento({ organizationId: org, pacienteId: f.pacienteId, actorId: e.actorId, tipo: "convenio.saldo_aplicado", detalle: { convenioId: config.convenioId, facturaId: f.id, factura: numeroFactura(f.numero), valor: monto, estado } }, tx);
  // Pagar con saldo no genera beneficio nuevo sobre ese valor (basesPagadas lo excluye), pero la cuenta puede quedar PAGADA con parte en dinero.
  await sincronizarBeneficiosFactura(tx, { organizationId: org, facturaId: f.id, actorId: e.actorId });
  return null;
}

/** Revierte (no borra) las aplicaciones de saldo ligadas a un pago anulado o a una factura anulada. */
export async function revertirAplicaciones(tx: Tx, e: { organizationId: string; pagoId?: string; facturaId?: string }) {
  const donde = { organizationId: e.organizationId, revertidaEn: null, ...(e.pagoId ? { pagoId: e.pagoId } : { facturaId: e.facturaId, forma: "DESCUENTO" as const }) };
  const apls = await tx.aplicacionBeneficio.findMany({ where: donde });
  for (const a of apls) {
    const { count } = await tx.aplicacionBeneficio.updateMany({ where: { id: a.id, organizationId: e.organizationId, revertidaEn: null }, data: { revertidaEn: new Date() } });
    if (count) await recalcularAplicados(tx, e.organizationId, a.convenioId);
  }
}

/** Descuento automático para una factura nueva del pagador (entrega DESCUENTO_EN_FACTURA): usa el saldo disponible hasta el 50 % de la cuenta; el resto queda para las siguientes. */
export async function descuentoParaFactura(tx: Tx, e: { organizationId: string; convenioId: string | null; doctorId?: string | null; subtotales: number[] }): Promise<{ convenioId: string; descuentos: number[] } | null> {
  const org = e.organizationId;
  const donde = [...(e.convenioId ? [{ convenioId: e.convenioId }] : []), ...(e.doctorId ? [{ doctorId: e.doctorId }] : [])];
  const config = donde.length ? await tx.convenioBeneficio.findFirst({ where: { organizationId: org, OR: donde, activo: true, entrega: "DESCUENTO_EN_FACTURA" } }) : null;
  if (!config) return null;
  await tx.$queryRaw`SELECT id FROM "Convenio" WHERE id = ${config.convenioId} AND "organizationId" = ${org} FOR UPDATE`;
  const { disponible } = await totalesConvenio(tx, org, config.convenioId);
  const subtotal = e.subtotales.reduce((t, s) => t + s, 0);
  const monto = Math.min(disponible, Math.floor(subtotal / 2)); // la cuenta nunca queda en 0 ni casi en 0
  if (monto <= 0) return null;
  return { convenioId: config.convenioId, descuentos: repartirDescuento(e.subtotales, monto) };
}

export async function registrarDescuentoAplicado(tx: Tx, e: { organizationId: string; convenioId: string; facturaId: string; valor: number; actorId: string | null; pacienteId: string | null; numero: number }) {
  await tx.aplicacionBeneficio.create({ data: { organizationId: e.organizationId, convenioId: e.convenioId, facturaId: e.facturaId, forma: "DESCUENTO", valor: e.valor, creadoPorId: e.actorId } });
  await recalcularAplicados(tx, e.organizationId, e.convenioId);
  await registrarEvento({ organizationId: e.organizationId, pacienteId: e.pacienteId, actorId: e.actorId, tipo: "convenio.descuento_aplicado", detalle: { convenioId: e.convenioId, facturaId: e.facturaId, factura: numeroFactura(e.numero), valor: e.valor } }, tx);
}

/** Cierra una liquidación ABIERTA: sus movimientos pasan a LIQUIDADO y queda el total neto. Condicionado al estado para que dos cierres no choquen. */
export async function cerrarLiquidacionBeneficio(tx: Tx, e: { organizationId: string; liquidacionId: string; actorId: string }): Promise<string | null> {
  const org = e.organizationId;
  const l = await tx.liquidacionBeneficio.findFirst({ where: { id: e.liquidacionId, organizationId: org } });
  if (!l) return "Liquidación no encontrada";
  const { count } = await tx.liquidacionBeneficio.updateMany({ where: { id: l.id, organizationId: org, estado: "ABIERTA" }, data: { estado: "CERRADA", cerradaEn: new Date(), cerradaPorId: e.actorId } });
  if (!count) return "La liquidación ya está cerrada";
  await tx.movimientoBeneficio.updateMany({ where: { organizationId: org, liquidacionId: l.id, estado: "GENERADO" }, data: { estado: "LIQUIDADO" } });
  const suma = await tx.movimientoBeneficio.aggregate({ where: { organizationId: org, liquidacionId: l.id }, _sum: { beneficio: true } });
  const total = suma._sum.beneficio ?? 0;
  await tx.liquidacionBeneficio.update({ where: { id: l.id }, data: { total } });
  await recalcularAplicados(tx, org, l.convenioId);
  await registrarEvento({ organizationId: org, actorId: e.actorId, tipo: "convenio.liquidacion_cerrada", detalle: { convenioId: l.convenioId, liquidacionId: l.id, mes: l.mes, total } }, tx);
  return null;
}

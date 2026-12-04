// Consultas del convenio por volumen para el tablero, el detalle por cliente y el CSV. Todas acotadas por centro. Sin datos clínicos: solo paciente, servicio y valores.
import { prisma } from "@dent-view/db";
import { mesBogota, totalesBeneficio, type EstadoMovimiento } from "@/lib/convenio-beneficio";

export type FiltrosBeneficio = { mes?: string; convenioId?: string; estado?: string; servicioId?: string };
const ESTADOS = ["GENERADO", "LIQUIDADO", "APLICADO", "REVERSADO"];

const donde = (org: string, f: FiltrosBeneficio) => ({
  organizationId: org,
  ...(f.mes && /^\d{4}-\d{2}$/.test(f.mes) ? { mes: f.mes } : {}),
  ...(f.convenioId ? { convenioId: f.convenioId } : {}),
  ...(f.servicioId ? { servicioId: f.servicioId } : {}),
  ...(f.estado && ESTADOS.includes(f.estado) ? { estado: f.estado as EstadoMovimiento } : {}),
});

export type FilaMovimiento = {
  id: string; fechaPago: Date; mes: string; convenio: string; convenioId: string; paciente: string; servicio: string; factura: number | null;
  valorServicio: number; beneficio: number; estado: EstadoMovimiento; reversa: boolean; regla: string;
};

const textoRegla = (r: unknown) => {
  const x = (r ?? {}) as { version?: number; tipo?: string; valor?: number; origen?: string };
  return x.tipo ? `v${x.version} · ${x.tipo === "PORCENTAJE" ? `${x.valor} %` : `$ ${x.valor}`} (${x.origen === "SERVICIO" ? "excepción" : x.origen === "TRAMO" ? "tramo" : "base"})` : "";
};

/** Movimientos con nombres resueltos (paciente, convenio, número de cuenta), nuevos primero. */
export async function movimientosBeneficio(org: string, f: FiltrosBeneficio, limite?: number): Promise<{ filas: FilaMovimiento[]; total: number; sumaBeneficio: number; sumaValor: number }> {
  const w = donde(org, f);
  const [movs, agg] = await Promise.all([
    prisma.movimientoBeneficio.findMany({ where: w, orderBy: [{ fechaPago: "desc" }, { creadoEn: "desc" }], ...(limite ? { take: limite } : {}) }),
    prisma.movimientoBeneficio.aggregate({ where: w, _count: true, _sum: { beneficio: true, valorServicio: true } }),
  ]);
  const un = <T>(l: (T | null | undefined)[]) => [...new Set(l.filter((x): x is T => !!x))];
  const [pacientes, convenios, facturas] = await Promise.all([
    prisma.pacienteTenant.findMany({ where: { organizationId: org, id: { in: un(movs.map((m) => m.pacienteId)) } }, select: { id: true, nombre: true } }),
    prisma.convenio.findMany({ where: { organizationId: org, id: { in: un(movs.map((m) => m.convenioId)) } }, select: { id: true, nombre: true } }),
    prisma.factura.findMany({ where: { organizationId: org, id: { in: un(movs.map((m) => m.facturaId)) } }, select: { id: true, numero: true } }),
  ]);
  const pn = new Map(pacientes.map((p) => [p.id, p.nombre]));
  const cn = new Map(convenios.map((c) => [c.id, c.nombre]));
  const fn = new Map(facturas.map((x) => [x.id, x.numero]));
  return {
    total: agg._count,
    sumaBeneficio: agg._sum.beneficio ?? 0,
    sumaValor: agg._sum.valorServicio ?? 0,
    filas: movs.map((m) => ({
      id: m.id, fechaPago: m.fechaPago, mes: m.mes, convenioId: m.convenioId, convenio: cn.get(m.convenioId) ?? "—", paciente: (m.pacienteId && pn.get(m.pacienteId)) || "—",
      servicio: m.servicioNombre, factura: fn.get(m.facturaId) ?? null, valorServicio: m.valorServicio, beneficio: m.beneficio, estado: m.estado, reversa: m.tipo === "REVERSA", regla: textoRegla(m.regla),
    })),
  };
}

/** Opciones de los filtros: meses con movimientos y servicios que han generado beneficio. */
export async function opcionesFiltros(org: string) {
  const [meses, servicios] = await Promise.all([
    prisma.movimientoBeneficio.groupBy({ by: ["mes"], where: { organizationId: org }, orderBy: { mes: "desc" } }),
    prisma.movimientoBeneficio.groupBy({ by: ["servicioId", "servicioNombre"], where: { organizationId: org, servicioId: { not: null } }, orderBy: { servicioNombre: "asc" } }),
  ]);
  const unicos = new Map(servicios.map((s) => [s.servicioId!, s.servicioNombre]));
  return { meses: meses.map((m) => m.mes), servicios: [...unicos].map(([valor, texto]) => ({ valor, texto })) };
}

/** Tablero: por mes y por cliente. Los totales salen de totalesBeneficio (generado = liquidado + por liquidar). */
export async function resumenBeneficios(org: string, convenioId?: string) {
  const w = { organizationId: org, ...(convenioId ? { convenioId } : {}) };
  const [movs, apls, convenios] = await Promise.all([
    prisma.movimientoBeneficio.findMany({ where: w, select: { convenioId: true, mes: true, tipo: true, estado: true, beneficio: true, liquidacion: { select: { estado: true } } } }),
    prisma.aplicacionBeneficio.findMany({ where: w, select: { convenioId: true, valor: true, revertidaEn: true, creadoEn: true } }),
    prisma.convenio.findMany({ where: { organizationId: org, ...(convenioId ? { id: convenioId } : {}), beneficio: { isNot: null } }, select: { id: true, nombre: true } }),
  ]);
  const rm = movs.map((m) => ({ convenioId: m.convenioId, mes: m.mes, tipo: m.tipo, estado: m.estado, beneficio: m.beneficio, liquidacionCerrada: m.liquidacion.estado === "CERRADA" }));
  const ra = apls.map((a) => ({ convenioId: a.convenioId, valor: a.valor, revertida: !!a.revertidaEn, mes: mesBogota(a.creadoEn) }));
  const meses = [...new Set([...rm.map((m) => m.mes), ...ra.filter((a) => !a.revertida).map((a) => a.mes)])].sort();
  let acumulado = 0;
  const porMes = meses.map((mes) => {
    const t = totalesBeneficio(rm.filter((m) => m.mes === mes), ra.filter((a) => a.mes === mes));
    acumulado += t.liquidado - t.aplicado;
    return { mes, generado: t.generado, liquidado: t.liquidado, aplicado: t.aplicado, porLiquidar: t.porLiquidar, saldoAcumulado: acumulado };
  });
  const nombres = new Map(convenios.map((c) => [c.id, c.nombre]));
  const ids = [...new Set([...convenios.map((c) => c.id), ...rm.map((m) => m.convenioId)])];
  const porConvenio = ids.map((id) => ({ convenioId: id, nombre: nombres.get(id) ?? "—", ...totalesBeneficio(rm.filter((m) => m.convenioId === id), ra.filter((a) => a.convenioId === id)) })).sort((a, b) => b.generado - a.generado);
  return { total: totalesBeneficio(rm, ra), porMes: porMes.reverse(), porConvenio };
}

const comillas = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
/** CSV (UTF-8 con BOM para Excel); neutraliza fórmulas en texto libre. */
export function aCsv(filas: FilaMovimiento[]) {
  const seguro = (t: string) => (/^[=+\-@\t\r]/.test(t) ? `'${t}` : t);
  const cab = ["Fecha de pago", "Mes", "Cliente", "Paciente", "Servicio", "Cuenta", "Valor pagado", "Beneficio", "Estado", "Tipo", "Regla"];
  const lineas = filas.map((m) => [m.fechaPago.toISOString().slice(0, 10), m.mes, seguro(m.convenio), seguro(m.paciente), seguro(m.servicio), m.factura ?? "", m.valorServicio, m.beneficio, m.estado, m.reversa ? "Reversa" : "Beneficio", m.regla].map(comillas).join(","));
  return `﻿${[cab.map(comillas).join(","), ...lineas].join("\r\n")}\r\n`;
}

/** Beneficio activo del pagador (convenio y/o doctor que paga), para los avisos en la orden y la cuenta. null si no tiene. */
export async function beneficioDePagador(org: string, p: { convenioId?: string | null; doctorId?: string | null }) {
  const donde = [...(p.convenioId ? [{ convenioId: p.convenioId }] : []), ...(p.doctorId ? [{ doctorId: p.doctorId }] : [])];
  if (!donde.length) return null;
  return prisma.convenioBeneficio.findFirst({ where: { organizationId: org, activo: true, OR: donde }, select: { convenioId: true, entrega: true } });
}

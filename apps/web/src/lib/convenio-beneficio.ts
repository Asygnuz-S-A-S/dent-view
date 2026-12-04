// Convenio por volumen: lógica pura (sin base de datos). Es un beneficio comercial (descuento o saldo a favor) para el cliente que COMPRA
// y paga los servicios; NO es una comisión ni un pago por remitir pacientes (Ley 35/1989, Ley 23/1981). Montos en COP enteros.
export const AVISO_LEGAL_BENEFICIO = "Este beneficio es un descuento comercial al cliente que compra los servicios. No es un pago por remitir pacientes. Valida el texto del convenio con tu asesor legal.";

export type TipoBeneficio = "PORCENTAJE" | "VALOR_FIJO";
export type EntregaBeneficio = "DESCUENTO_EN_FACTURA" | "SALDO_A_FAVOR";
export const ETIQUETA_TIPO_BENEFICIO: Record<TipoBeneficio, string> = { PORCENTAJE: "Porcentaje", VALOR_FIJO: "Valor fijo por estudio" };
export const ETIQUETA_ENTREGA: Record<EntregaBeneficio, string> = { DESCUENTO_EN_FACTURA: "Descuento en la factura", SALDO_A_FAVOR: "Saldo a favor" };
export const ESTADOS_MOVIMIENTO = ["GENERADO", "LIQUIDADO", "APLICADO", "REVERSADO"] as const;
export type EstadoMovimiento = (typeof ESTADOS_MOVIMIENTO)[number];
export const ETIQUETA_ESTADO_MOVIMIENTO: Record<EstadoMovimiento, string> = { GENERADO: "Generado", LIQUIDADO: "Liquidado", APLICADO: "Aplicado", REVERSADO: "Reversado" };
/** Convenios de aseguradoras/EPS no son clientes que compran con beneficio comercial. */
export const PAGADORES_SIN_BENEFICIO = ["EPS", "PREPAGADA", "POLIZA"] as const;

export type Tramo = { desde: number; valor: number };
export type ReglaBeneficio = {
  version: number;
  tipo: TipoBeneficio;
  valor: number;
  entrega: EntregaBeneficio;
  /** "YYYY-MM-DD" inclusivas. */
  vigenteDesde: string | null;
  vigenteHasta: string | null;
  topeMensual: number | null;
  tramos: Tramo[];
  /** servicioId -> excepción (reemplaza valor base y tramos). */
  servicios: Record<string, { tipo: TipoBeneficio; valor: number }>;
};
/** Copia congelada en cada movimiento. */
export type ReglaAplicada = { version: number; tipo: TipoBeneficio; valor: number; origen: "SERVICIO" | "TRAMO" | "BASE"; entrega: EntregaBeneficio; topeMensual: number | null };

export const mesDe = (fecha: string) => fecha.slice(0, 7);
/** Mes calendario de Bogotá (UTC-5) de un instante, "YYYY-MM". */
export const mesBogota = (d: Date) => new Date(d.getTime() - 5 * 3600_000).toISOString().slice(0, 7);
export const diaBogota = (d: Date) => new Date(d.getTime() - 5 * 3600_000).toISOString().slice(0, 10);
export const mesSiguiente = (mes: string) => {
  const [a, m] = mes.split("-").map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
};

export const reglaVigente = (r: Pick<ReglaBeneficio, "vigenteDesde" | "vigenteHasta">, fecha: string) =>
  (!r.vigenteDesde || fecha >= r.vigenteDesde) && (!r.vigenteHasta || fecha <= r.vigenteHasta);

/** Regla que toca al estudio número `ordinal` del mes (1 = primero): excepción por servicio > tramo > valor base. */
export function reglaDelEstudio(r: ReglaBeneficio, servicioId: string | null, ordinal: number): Pick<ReglaAplicada, "tipo" | "valor" | "origen"> {
  const ex = servicioId ? r.servicios[servicioId] : undefined;
  if (ex) return { ...ex, origen: "SERVICIO" };
  const tramo = [...r.tramos].filter((t) => ordinal >= t.desde).sort((a, b) => b.desde - a.desde)[0];
  return tramo ? { tipo: r.tipo, valor: tramo.valor, origen: "TRAMO" } : { tipo: r.tipo, valor: r.valor, origen: "BASE" };
}

/** Beneficio de una línea: porcentaje sobre lo pagado (redondeo hacia abajo) o valor fijo por unidad; nunca más que lo pagado. */
export const beneficioLinea = (tipo: TipoBeneficio, valor: number, base: number, cantidad: number) =>
  Math.max(0, Math.min(base, tipo === "PORCENTAJE" ? Math.floor((base * valor) / 100) : Math.round(valor) * cantidad));

export type LineaPagada = { facturaItemId: string; servicioId: string | null; descripcion: string; cantidad: number; base: number };
export type LineaBeneficio = LineaPagada & { beneficio: number; regla: ReglaAplicada };

/**
 * Beneficios de las líneas pagadas de una factura. `volumenMes` = estudios ya con beneficio vigente en el mes; `usadoMes` = beneficio vigente del mes
 * (para el tope). Fuera de vigencia no hay beneficio. Las líneas sin beneficio (0) no generan movimiento.
 */
export function calcularBeneficios(r: ReglaBeneficio, lineas: LineaPagada[], c: { fechaPago: string; volumenMes: number; usadoMes: number }): LineaBeneficio[] {
  if (!reglaVigente(r, c.fechaPago)) return [];
  let volumen = c.volumenMes;
  let usado = c.usadoMes;
  const salida: LineaBeneficio[] = [];
  for (const l of lineas) {
    if (l.base <= 0) continue;
    const a = reglaDelEstudio(r, l.servicioId, volumen + 1);
    volumen += l.cantidad;
    let b = beneficioLinea(a.tipo, a.valor, l.base, l.cantidad);
    if (r.topeMensual !== null) b = Math.min(b, Math.max(0, r.topeMensual - usado));
    if (b <= 0) continue;
    usado += b;
    salida.push({ ...l, beneficio: b, regla: { version: r.version, tipo: a.tipo, valor: a.valor, origen: a.origen, entrega: r.entrega, topeMensual: r.topeMensual } });
  }
  return salida;
}

/** Base pagada de cada línea: valor neto de la línea * (lo pagado en dinero / lo facturado), sin pasar de la línea. El saldo de convenio no cuenta como pago del cliente. */
export function basesPagadas(items: { id: string; neto: number }[], pagadoEfectivo: number, totalFactura: number): Map<string, number> {
  const suma = items.reduce((t, i) => t + i.neto, 0);
  const pagado = Math.max(0, Math.min(pagadoEfectivo, totalFactura, suma));
  return new Map(items.map((i) => [i.id, suma > 0 ? Math.floor((i.neto * pagado) / suma) : 0]));
}

/** Reparte el descuento sobre las líneas de una factura nueva en orden, sin dejar ninguna negativa. */
export function repartirDescuento(subtotales: number[], descuento: number): number[] {
  let resto = descuento;
  return subtotales.map((s) => {
    const d = Math.min(s, resto);
    resto -= d;
    return d;
  });
}

export type MovimientoResumen = { mes: string; tipo: "BENEFICIO" | "REVERSA"; estado: EstadoMovimiento; beneficio: number; liquidacionCerrada: boolean };
export type AplicacionResumen = { valor: number; revertida: boolean };

/**
 * Totales que cuadran por construcción: generado (neto de reversas) = liquidado + porLiquidar.
 * Disponible = liquidado + reversas aún abiertas (restan de inmediato) - aplicado, nunca negativo.
 */
export function totalesBeneficio(movs: MovimientoResumen[], apls: AplicacionResumen[]) {
  const generado = movs.reduce((t, m) => t + m.beneficio, 0);
  const liquidado = movs.filter((m) => m.liquidacionCerrada).reduce((t, m) => t + m.beneficio, 0);
  const reversasAbiertas = movs.filter((m) => !m.liquidacionCerrada && m.tipo === "REVERSA").reduce((t, m) => t + m.beneficio, 0);
  const aplicado = apls.filter((a) => !a.revertida).reduce((t, a) => t + a.valor, 0);
  return { generado, liquidado, porLiquidar: generado - liquidado, aplicado, disponible: Math.max(0, liquidado + reversasAbiertas - aplicado) };
}

/** Marca como APLICADO (primero entrado, primero aplicado) los movimientos liquidados que el saldo aplicado ya cubre por completo. */
export function estadosTrasAplicar(liquidados: { id: string; beneficio: number }[], aplicado: number): Map<string, "LIQUIDADO" | "APLICADO"> {
  let resto = aplicado;
  let cubre = true; // en orden: al primero que no alcanza, los siguientes quedan LIQUIDADO
  return new Map(liquidados.map((m) => {
    cubre = cubre && resto >= m.beneficio;
    if (cubre) resto -= m.beneficio;
    return [m.id, cubre ? ("APLICADO" as const) : ("LIQUIDADO" as const)];
  }));
}

/** Cuánto saldo se puede usar en una cuenta: lo disponible sin pasar de lo que falta por pagar. */
export const saldoUsable = (disponible: number, pendienteCuenta: number) => Math.max(0, Math.min(disponible, pendienteCuenta));

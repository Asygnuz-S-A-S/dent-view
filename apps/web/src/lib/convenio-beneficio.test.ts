import { describe, expect, it } from "vitest";
import { basesPagadas, beneficioLinea, calcularBeneficios, estadosTrasAplicar, mesBogota, mesSiguiente, repartirDescuento, saldoUsable, totalesBeneficio, type ReglaBeneficio } from "./convenio-beneficio";

const base: ReglaBeneficio = { version: 1, tipo: "PORCENTAJE", valor: 5, entrega: "SALDO_A_FAVOR", vigenteDesde: null, vigenteHasta: null, topeMensual: null, tramos: [], servicios: {} };
const linea = (id: string, base: number, servicioId: string | null = "s1", cantidad = 1) => ({ facturaItemId: id, servicioId, descripcion: id, cantidad, base });
const ctx = { fechaPago: "2026-12-10", volumenMes: 0, usadoMes: 0 };

describe("cálculo del beneficio por volumen", () => {
  it("porcentaje sobre lo pagado, redondeado hacia abajo", () => {
    expect(beneficioLinea("PORCENTAJE", 5, 100_001, 1)).toBe(5000);
    expect(calcularBeneficios(base, [linea("a", 190_000)], ctx)[0]!.beneficio).toBe(9500);
  });
  it("valor fijo por unidad y nunca más que lo pagado", () => {
    expect(beneficioLinea("VALOR_FIJO", 10_000, 50_000, 3)).toBe(30_000);
    expect(beneficioLinea("VALOR_FIJO", 10_000, 15_000, 3)).toBe(15_000);
  });
  it("tramos por volumen mensual: del estudio 11 en adelante cambia el porcentaje", () => {
    const r = { ...base, tramos: [{ desde: 11, valor: 8 }] };
    const l = calcularBeneficios(r, [linea("a", 100_000), linea("b", 100_000)], { ...ctx, volumenMes: 9 });
    expect(l.map((x) => [x.beneficio, x.regla.origen, x.regla.valor])).toEqual([[5000, "BASE", 5], [8000, "TRAMO", 8]]);
  });
  it("la excepción por servicio gana al valor base y a los tramos", () => {
    const r: ReglaBeneficio = { ...base, tramos: [{ desde: 1, valor: 8 }], servicios: { cbct: { tipo: "VALOR_FIJO", valor: 20_000 } } };
    const [x] = calcularBeneficios(r, [linea("a", 300_000, "cbct")], ctx);
    expect(x!.beneficio).toBe(20_000);
    expect(x!.regla.origen).toBe("SERVICIO");
  });
  it("el tope mensual recorta y agota el beneficio", () => {
    const r = { ...base, valor: 10, topeMensual: 15_000 };
    const l = calcularBeneficios(r, [linea("a", 100_000), linea("b", 100_000), linea("c", 100_000)], { ...ctx, usadoMes: 2_000 });
    expect(l.map((x) => x.beneficio)).toEqual([10_000, 3_000]);
  });
  it("la vigencia es inclusiva y fuera de ella no hay beneficio", () => {
    const r = { ...base, vigenteDesde: "2026-12-10", vigenteHasta: "2026-12-31" };
    expect(calcularBeneficios(r, [linea("a", 100_000)], ctx)).toHaveLength(1);
    expect(calcularBeneficios(r, [linea("a", 100_000)], { ...ctx, fechaPago: "2026-12-09" })).toHaveLength(0);
    expect(calcularBeneficios(r, [linea("a", 100_000)], { ...ctx, fechaPago: "2027-01-01" })).toHaveLength(0);
  });
  it("congela la regla usada (versión, tipo, valor, entrega)", () => {
    const [x] = calcularBeneficios({ ...base, version: 3 }, [linea("a", 100_000)], ctx);
    expect(x!.regla).toEqual({ version: 3, tipo: "PORCENTAJE", valor: 5, origen: "BASE", entrega: "SALDO_A_FAVOR", topeMensual: null });
  });
  it("líneas sin valor pagado no generan movimiento", () => {
    expect(calcularBeneficios(base, [linea("a", 0)], ctx)).toEqual([]);
  });
});

describe("base pagada (solo lo que el pagador pagó en dinero)", () => {
  const items = [{ id: "a", neto: 60_000 }, { id: "b", neto: 40_000 }];
  it("factura pagada completa: base = valor de la línea", () => {
    expect([...basesPagadas(items, 100_000, 100_000).values()]).toEqual([60_000, 40_000]);
  });
  it("pago en parte con saldo de convenio: solo la parte en dinero cuenta", () => {
    expect([...basesPagadas(items, 50_000, 100_000).values()]).toEqual([30_000, 20_000]);
  });
  it("nada pagado en dinero no genera base", () => {
    expect([...basesPagadas(items, 0, 100_000).values()]).toEqual([0, 0]);
  });
});

describe("totales y saldo", () => {
  const m = (beneficio: number, cerrada: boolean, tipo: "BENEFICIO" | "REVERSA" = "BENEFICIO") => ({ mes: "2026-11", tipo, estado: "GENERADO" as const, beneficio, liquidacionCerrada: cerrada });
  it("generado = liquidado + por liquidar y el disponible descuenta lo aplicado", () => {
    const t = totalesBeneficio([m(10_000, true), m(5_000, true), m(7_000, false)], [{ valor: 4_000, revertida: false }, { valor: 9_999, revertida: true }]);
    expect(t).toEqual({ generado: 22_000, liquidado: 15_000, porLiquidar: 7_000, aplicado: 4_000, disponible: 11_000 });
    expect(t.liquidado + t.porLiquidar).toBe(t.generado);
  });
  it("una reversa en mes abierto resta de inmediato del saldo y nunca queda negativo", () => {
    expect(totalesBeneficio([m(10_000, true), m(-10_000, false, "REVERSA")], []).disponible).toBe(0);
    expect(totalesBeneficio([m(1_000, true), m(-5_000, false, "REVERSA")], []).disponible).toBe(0);
  });
  it("aplicar saldo no se pasa del disponible ni de lo que debe la cuenta", () => {
    expect(saldoUsable(50_000, 80_000)).toBe(50_000);
    expect(saldoUsable(50_000, 20_000)).toBe(20_000);
    expect(saldoUsable(0, 20_000)).toBe(0);
    expect(saldoUsable(50_000, -3)).toBe(0);
  });
  it("marca APLICADO solo los movimientos que el saldo aplicado cubre completos, en orden", () => {
    const l = [{ id: "a", beneficio: 5_000 }, { id: "b", beneficio: 8_000 }, { id: "c", beneficio: 2_000 }];
    expect([...estadosTrasAplicar(l, 12_000).entries()]).toEqual([["a", "APLICADO"], ["b", "LIQUIDADO"], ["c", "LIQUIDADO"]]);
    expect([...estadosTrasAplicar(l, 0).values()]).toEqual(["LIQUIDADO", "LIQUIDADO", "LIQUIDADO"]);
  });
  it("el descuento se reparte sin dejar líneas negativas", () => {
    expect(repartirDescuento([30_000, 20_000, 10_000], 40_000)).toEqual([30_000, 10_000, 0]);
  });
});

describe("meses", () => {
  it("mes de Bogotá y siguiente", () => {
    expect(mesBogota(new Date("2026-12-01T03:00:00Z"))).toBe("2026-11"); // 22:00 del 30 de noviembre en Bogotá
    expect(mesSiguiente("2026-12")).toBe("2027-01");
    expect(mesSiguiente("2026-03")).toBe("2026-04");
  });
});

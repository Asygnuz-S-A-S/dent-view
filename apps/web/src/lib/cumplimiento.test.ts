import { describe, expect, it } from "vitest";
import { diasParaVencer, estadoPorFecha, evaluarCumplimiento, requiereAviso, type EntradaCumplimiento, type ObligacionDato } from "./cumplimiento";
import { TIPOS_CENTRO } from "./tipo-centro";

const AHORA = new Date("2026-11-28T15:00:00Z"); // 10:00 en Bogotá
const en = (dias: number) => new Date(Date.UTC(2026, 10, 28 + dias));
const lic = (dias: number, id = "a", tipo: ObligacionDato["tipo"] = "LICENCIA_RAYOS_X"): ObligacionDato => ({
  id, tipo, numero: `N-${id}`, entidad: null, categoria: "II", fechaExpedicion: null, fechaVencimiento: en(dias), notas: null,
});
const base = (o: Partial<EntradaCumplimiento> = {}): EntradaCumplimiento => ({
  tipoCentro: "CENTRO_RADIOLOGICO", facturacion: null, conexionesFe: [], obligaciones: [], solicitudesAbiertas: [], ahora: AHORA, ...o,
});
const fila = (items: ReturnType<typeof evaluarCumplimiento>, clave: string) => items.find((i) => i.clave === clave)!;

describe("fechas de vencimiento", () => {
  it.each([[91, "AL_DIA"], [90, "POR_VENCER"], [60, "POR_VENCER"], [30, "POR_VENCER"], [0, "POR_VENCER"], [-1, "VENCIDO"]])("%i días -> %s", (d, estado) => {
    expect(estadoPorFecha(d).estado).toBe(estado);
    expect(diasParaVencer(en(d), AHORA)).toBe(d);
  });
  it("textos", () => {
    expect(estadoPorFecha(0).motivo).toBe("Vence hoy");
    expect(estadoPorFecha(-1).motivo).toBe("Venció hace 1 día");
    expect(estadoPorFecha(20).motivo).toBe("Vence en 20 días");
  });
  it("22:30 en Bogotá (03:30Z del día siguiente) sigue siendo el mismo día", () => {
    expect(diasParaVencer(new Date("2026-11-28T00:00:00Z"), new Date("2026-11-29T03:30:00Z"))).toBe(0);
  });
});

describe("enlaces y textos", () => {
  it("RDA apunta a conectores e historia clínica no queda pendiente ni usa jerga", () => {
    const filas = evaluarCumplimiento(base());
    expect(fila(filas, "rda").href).toBe("/integraciones/conectores");
    expect(fila(filas, "historia").estado).toBe("AL_DIA");
    expect(JSON.stringify(filas)).not.toMatch(/M3|60 y 30/);
  });
});

describe("facturación", () => {
  const pr = { codigoPrestador: "110010000001" };
  const real = { proveedor: "ALEGRA", modo: "PRODUCCION" as const, activa: true };
  const casos: [string, Partial<EntradaCumplimiento>, string, string][] = [
    ["sin configuración", { facturacion: null }, "rips", "FALTA_CONFIGURAR"],
    ["sin RIPS ni FEV", { facturacion: { generaRips: false, emiteFev: false, ...pr } }, "rips", "FALTA_CONFIGURAR"],
    ["RIPS sin código", { facturacion: { generaRips: true, emiteFev: false, codigoPrestador: " " } }, "rips", "FALTA_CONFIGURAR"],
    ["RIPS con código", { facturacion: { generaRips: true, emiteFev: false, ...pr } }, "rips", "AL_DIA"],
    ["FEV sin conexión", { facturacion: { generaRips: true, emiteFev: true, ...pr } }, "fev", "FALTA_CONFIGURAR"],
    ["FEV sandbox", { facturacion: { generaRips: true, emiteFev: true, ...pr }, conexionesFe: [{ ...real, modo: "SANDBOX" }] }, "fev", "FALTA_CONFIGURAR"],
    ["FEV simulado en producción", { facturacion: { generaRips: true, emiteFev: true, ...pr }, conexionesFe: [{ ...real, proveedor: "SIMULADO" }] }, "fev", "FALTA_CONFIGURAR"],
    ["FEV producción inactiva", { facturacion: { generaRips: true, emiteFev: true, ...pr }, conexionesFe: [{ ...real, activa: false }] }, "fev", "FALTA_CONFIGURAR"],
    ["FEV producción real", { facturacion: { generaRips: true, emiteFev: true, ...pr }, conexionesFe: [real] }, "fev", "AL_DIA"],
  ];
  it.each(casos)("%s", (_n, e, clave, estado) => {
    const items = evaluarCumplimiento(base(e));
    expect(fila(items, clave).estado).toBe(estado);
    for (const c of ["muv", "rda"]) {
      expect(fila(items, c).estado).toBe("FALTA_CONFIGURAR");
      expect(fila(items, c).motivo).toMatch(/credenciales/);
    }
    expect(fila(items, "rda").motivo).toContain("Exportable y validado localmente");
    expect(fila(items, "rda").motivo).not.toMatch(/\bcumple\b/i);
  });
});

describe("obligaciones y tipo de centro", () => {
  it("nunca dice que cumple, en ningún tipo", () => {
    for (const t of TIPOS_CENTRO) {
      const items = evaluarCumplimiento(base({ tipoCentro: t, obligaciones: [lic(20)], solicitudesAbiertas: [{ venceEn: en(3) }] }));
      expect(JSON.stringify(items)).not.toMatch(/cumple\b/i);
    }
  });
  it("laboratorio: rayos X, dosimetría y control de calidad no aplican aunque haya registros; REPS pendiente", () => {
    const items = evaluarCumplimiento(base({ tipoCentro: "LABORATORIO_DENTAL", obligaciones: [lic(20), lic(5, "d", "DOSIMETRIA")] }));
    for (const c of ["LICENCIA_RAYOS_X", "DOSIMETRIA", "CONTROL_CALIDAD"]) expect(fila(items, c).estado).toBe("NO_APLICA");
    expect(fila(items, "HABILITACION_REPS").estado).toBe("FALTA_CONFIGURAR");
    expect(requiereAviso(items)).toBe(false);
  });
  it("varias licencias: una fila por registro y aviso solo si alguna vence pronto", () => {
    const items = evaluarCumplimiento(base({ obligaciones: [lic(20, "a"), lic(200, "b")] }));
    expect(items.filter((i) => i.obligacion?.tipo === "LICENCIA_RAYOS_X")).toHaveLength(2);
    expect(requiereAviso(items)).toBe(true);
    expect(requiereAviso(evaluarCumplimiento(base({ obligaciones: [lic(91), lic(400, "b")] })))).toBe(false);
    expect(requiereAviso(evaluarCumplimiento(base({ obligaciones: [lic(-1)] })))).toBe(true);
  });
  it("sin registros, la fila pide registrar", () => {
    const f = fila(evaluarCumplimiento(base()), "HABILITACION_REPS");
    expect(f.estado).toBe("FALTA_CONFIGURAR");
    expect(f.registrar).toBe("HABILITACION_REPS");
  });
});

describe("datos personales y enlaces", () => {
  it("vencida, abierta y ninguna; una abierta sola no dispara el aviso", () => {
    expect(fila(evaluarCumplimiento(base({ solicitudesAbiertas: [{ venceEn: en(-2) }] })), "datos").estado).toBe("VENCIDO");
    const abierta = evaluarCumplimiento(base({ solicitudesAbiertas: [{ venceEn: en(5) }] }));
    expect(fila(abierta, "datos").estado).toBe("POR_VENCER");
    expect(requiereAviso(abierta)).toBe(false);
    expect(fila(evaluarCumplimiento(base()), "datos").estado).toBe("AL_DIA");
  });
  it("toda fila pendiente sin registro tiene enlace interno", () => {
    for (const t of TIPOS_CENTRO) {
      for (const i of evaluarCumplimiento(base({ tipoCentro: t, solicitudesAbiertas: [{ venceEn: en(1) }] }))) {
        if (["FALTA_CONFIGURAR", "POR_VENCER", "VENCIDO"].includes(i.estado) && !i.obligacion && !i.registrar) expect(i.href).toMatch(/^\//);
      }
    }
  });
});

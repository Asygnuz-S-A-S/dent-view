import { describe, expect, it } from "vitest";
import { limitarIp } from "./entrega";
import { esBot, validarSolicitud } from "./solicitud-demo";
import { CAMPO_TRAMPA } from "./solicitud-demo-campos";

const base = { nombre: "Ana Pérez", centro: "Centro Demo", tipoCentro: "CENTRO_RADIOLOGICO", ciudad: "Bogotá", celular: "+57 300 123 4567", correo: "Ana@Centro.COM", mensaje: "", consentimiento: "on" };
const fd = (o: Record<string, string> = {}) => { const f = new FormData(); for (const [k, v] of Object.entries({ ...base, ...o })) f.set(k, v); return f; };
const sinConsentimiento = () => { const f = fd(); f.delete("consentimiento"); return f; };
const errores = (f: FormData) => { const r = validarSolicitud(f); return r.ok ? null : r.errores; };

describe("validarSolicitud", () => {
  it("normaliza celular y correo", () => {
    const r = validarSolicitud(fd());
    expect(r.ok && r.datos.celular).toBe("3001234567");
    expect(r.ok && r.datos.correo).toBe("ana@centro.com");
  });
  it("exige el consentimiento", () => expect(Object.keys(errores(sinConsentimiento())!)).toEqual(["consentimiento"]));
  it("correo y celular inválidos: errores en el orden de los campos", () => {
    expect(Object.keys(errores(fd({ correo: "ana@", celular: "6015550166" }))!)).toEqual(["celular", "correo"]);
    expect(errores(fd({ celular: "12345" }))?.celular).toBeTruthy();
  });
  it("longitudes", () => {
    expect(errores(fd({ nombre: "a".repeat(81) }))?.nombre).toBeTruthy();
    expect(errores(fd({ mensaje: "a".repeat(1001) }))?.mensaje).toBeTruthy();
    expect(errores(fd({ mensaje: "a".repeat(1000) }))).toBeNull();
  });
  it("rechaza HTML en nombre y acepta <> en el mensaje (se escapa al mostrar)", () => {
    expect(errores(fd({ nombre: "<b>Ana</b>" }))?.nombre).toBeTruthy();
    expect(errores(fd({ mensaje: "<img onerror>" }))).toBeNull();
  });
  it("tipo desconocido", () => expect(errores(fd({ tipoCentro: "GERENCIA" }))?.tipoCentro).toBeTruthy());
  it("honeypot", () => {
    expect(esBot(fd())).toBe(false);
    expect(esBot(fd({ [CAMPO_TRAMPA]: "x" }))).toBe(true);
  });
});

describe("limitarIp con mapa propio", () => {
  it("bloquea el intento 31, no afecta a otro mapa y vuelve a pasar tras la ventana", () => {
    const m = new Map<string, number[]>(), otro = new Map<string, number[]>();
    for (let i = 0; i < 30; i++) expect(limitarIp(m, "1.1.1.1", 1000, 30, 600_000)).toBe(true);
    expect(limitarIp(m, "1.1.1.1", 1000, 30, 600_000)).toBe(false);
    expect(limitarIp(otro, "1.1.1.1", 1000, 30, 600_000)).toBe(true);
    expect(limitarIp(m, "1.1.1.1", 1000 + 600_001, 30, 600_000)).toBe(true);
  });
});

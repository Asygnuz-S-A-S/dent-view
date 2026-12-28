import { describe, expect, it } from "vitest";
import { bogotaAUtc, FIN_DIA_MIN, hayCruce, hoyBogota, INICIO_DIA_MIN, primeraFranjaLibre, semanaDe, utcABogota } from "./agenda";

describe("zona Bogotá", () => {
  it("08:00 local = 13:00 UTC", () => {
    expect(bogotaAUtc("2026-11-19", 8 * 60).toISOString()).toBe("2026-11-19T13:00:00.000Z");
  });
  it("19:00 local cruza la medianoche UTC", () => {
    expect(bogotaAUtc("2026-11-19", 19 * 60).toISOString()).toBe("2026-11-20T00:00:00.000Z");
  });
  it("ida y vuelta", () => {
    expect(utcABogota(new Date("2026-11-20T00:15:00Z"))).toEqual({ fecha: "2026-11-19", minutos: 19 * 60 + 15 });
  });
  it("hoyBogota usa el día local", () => {
    expect(hoyBogota(new Date("2026-11-19T03:00:00Z"))).toBe("2026-11-18");
  });
});

describe("hayCruce", () => {
  const c = (h1: number, h2: number, salaId = "a", estado = "PROGRAMADA", id = "x") => ({
    id, salaId, estado, inicio: bogotaAUtc("2026-11-19", h1 * 60), fin: bogotaAUtc("2026-11-19", h2 * 60),
  });
  const base = [c(9, 10)];
  it("detecta solapes en la misma sala", () => {
    expect(hayCruce(base, c(9.5, 10.5, "a", "PROGRAMADA", "n"))).toBe(true);
    expect(hayCruce(base, c(8, 9.5, "a", "PROGRAMADA", "n"))).toBe(true);
  });
  it("permite citas contiguas, otra sala y canceladas", () => {
    expect(hayCruce(base, c(10, 11, "a", "PROGRAMADA", "n"))).toBe(false);
    expect(hayCruce(base, c(9, 10, "b", "PROGRAMADA", "n"))).toBe(false);
    expect(hayCruce([c(9, 10, "a", "CANCELADA")], c(9, 10, "a", "PROGRAMADA", "n"))).toBe(false);
  });
  it("ignora la propia cita al editar", () => {
    expect(hayCruce(base, c(9, 10, "a", "PROGRAMADA", "x"))).toBe(false);
  });
});

describe("primeraFranjaLibre", () => {
  const c = (inicioMin: number, duracion: number, salaId = "a") => ({ salaId, inicioMin, duracion });
  it("sala vacía: inicio del día", () => expect(primeraFranjaLibre([], "a", 0)).toBe(INICIO_DIA_MIN));
  it("salta una cita que ocupa la franja", () => expect(primeraFranjaLibre([c(9 * 60, 30)], "a", 9 * 60)).toBe(9 * 60 + 30));
  it("salta una cita larga", () => expect(primeraFranjaLibre([c(9 * 60, 45)], "a", 9 * 60)).toBe(9 * 60 + 45));
  it("otra sala no bloquea", () => expect(primeraFranjaLibre([c(9 * 60, 30, "b")], "a", 9 * 60)).toBe(9 * 60));
  it("alinea a la siguiente franja de 15 min", () => expect(primeraFranjaLibre([], "a", 9 * 60 + 7)).toBe(9 * 60 + 15));
  it("sin espacio antes del cierre: null", () => expect(primeraFranjaLibre([], "a", FIN_DIA_MIN - 15)).toBeNull());
});

describe("semanaDe", () => {
  it("va de lunes a domingo, también desde un domingo y al cruzar de año", () => {
    const esperada = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"];
    for (const f of ["2026-12-28", "2027-01-01", "2027-01-03"]) expect(semanaDe(f)).toEqual(esperada);
  });
});

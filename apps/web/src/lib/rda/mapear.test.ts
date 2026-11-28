import { describe, expect, it } from "vitest";
import { entrada } from "./fixture";
import { ErrorMapeoRda, mapearRda, SISTEMA_CUPS } from "./mapear";

const AHORA = new Date("2026-11-28T15:00:00Z");
const tipos = (b: ReturnType<typeof mapearRda>) => b.entry.map((e) => e.resource.resourceType);

describe("mapearRda", () => {
  it("arma un Bundle document con Composition primero y los 7 tipos", () => {
    const b = mapearRda(entrada(), AHORA);
    expect(b.type).toBe("document");
    expect(tipos(b)[0]).toBe("Composition");
    expect(new Set(tipos(b))).toEqual(new Set(["Composition", "Patient", "Practitioner", "Organization", "Encounter", "Condition", "Procedure"]));
    expect(JSON.stringify(b)).toContain("http://hl7.org/fhir/sid/icd-10");
    expect(JSON.stringify(b)).toContain(SISTEMA_CUPS);
  });
  it("sin CUPS no hay Procedure ni sección de procedimientos", () => {
    const b = mapearRda(entrada({ cups: [] }), AHORA);
    expect(tipos(b)).not.toContain("Procedure");
    expect(JSON.stringify(b)).not.toContain("Procedimientos");
  });
  it("sexo M es female y null es unknown", () => {
    const g = (sexo: string | null) => mapearRda(entrada({ paciente: { ...entrada().paciente, sexo } }), AHORA).entry[1].resource.gender;
    expect(g("M")).toBe("female");
    expect(g(null)).toBe("unknown");
  });
  it("es determinista", () => {
    expect(mapearRda(entrada(), AHORA)).toEqual(mapearRda(entrada(), AHORA));
  });
  it("escapa el XHTML de la narrativa", () => {
    const e = entrada();
    e.evolucion.hallazgos = '<script>alert("x")</script> & más';
    const s = JSON.stringify(mapearRda(e, AHORA));
    expect(s).not.toContain("<script>");
    expect(s).toContain("&lt;script&gt;");
  });
  it("junta todos los faltantes", () => {
    const e = entrada({ prestador: { codigoPrestador: null, nombre: "C", nit: null } });
    e.evolucion.diagnosticos = [];
    try { mapearRda(e, AHORA); expect.unreachable(); } catch (x) {
      expect(x).toBeInstanceOf(ErrorMapeoRda);
      expect((x as ErrorMapeoRda).faltan).toHaveLength(2);
    }
  });
  it("no filtra hash ni claves de almacenamiento", () => {
    expect(JSON.stringify(mapearRda(entrada(), AHORA))).not.toMatch(/hashContenido|"key"/);
  });
});

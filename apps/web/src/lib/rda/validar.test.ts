import { describe, expect, it } from "vitest";
import { entrada } from "./fixture";
import { type BundleFhir, mapearRda } from "./mapear";
import { validarRda } from "./validar";

const bueno = () => structuredClone(mapearRda(entrada(), new Date("2026-11-28T15:00:00Z")));
const rechaza = (b: unknown, parte: RegExp) => {
  const r = validarRda(b);
  expect(r.ok).toBe(false);
  expect(!r.ok && r.errores.join("|")).toMatch(parte);
};
const rec = (b: BundleFhir, t: string) => b.entry.find((e) => e.resource.resourceType === t)!.resource;

describe("validarRda", () => {
  it("acepta la salida de mapearRda", () => expect(validarRda(bueno())).toEqual({ ok: true }));
  it("Composition no primero", () => { const b = bueno(); b.entry.reverse(); rechaza(b, /bdl-11/); });
  it("referencia colgante", () => { const b = bueno(); rec(b, "Encounter").subject.reference = "urn:uuid:00000000-0000-4000-8000-000000000000"; rechaza(b, /sin resolver/); });
  it("fullUrl duplicado", () => { const b = bueno(); b.entry[1].fullUrl = b.entry[0].fullUrl; rechaza(b, /duplicado/); });
  it("Encounter.class ausente", () => { const b = bueno(); delete rec(b, "Encounter").class; rechaza(b, /Encounter\.class/); });
  it("type distinto de document", () => { const b = bueno() as unknown as Record<string, unknown>; b.type = "collection"; rechaza(b, /document/); });
  it("Bundle sin identifier", () => { const b = bueno() as unknown as Record<string, unknown>; delete b.identifier; rechaza(b, /identifier/); });
  it("birthDate mal formado", () => { const b = bueno(); rec(b, "Patient").birthDate = "04/05/1990"; rechaza(b, /birthDate/); });
  it("sección vacía", () => { const b = bueno(); rec(b, "Composition").section.push({ title: "Vacía" }); rechaza(b, /cmp-1/); });
});

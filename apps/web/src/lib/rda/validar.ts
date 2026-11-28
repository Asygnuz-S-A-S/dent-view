// Validación estructural local del RDA contra FHIR R4 base (sin librería FHIR). No equivale a conformidad con perfiles oficiales.
import { z } from "zod";

const FECHA = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;
const FECHA_HORA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:([0-5]\d|60)(\.\d+)?(Z|[+-]((0\d|1[0-3]):[0-5]\d|14:00))$/;
const URN = /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const texto = z.string().min(1);
const ref = z.object({ reference: texto });
const coding = z.object({ system: texto, code: texto });
const concepto = z.object({ coding: z.array(coding).min(1) });
const ident = z.object({ system: texto, value: texto });

const ESQUEMAS: Record<string, z.ZodType> = {
  Composition: z.object({
    status: z.enum(["preliminary", "final", "amended", "entered-in-error"]), type: concepto, subject: ref, date: z.string().regex(FECHA_HORA, "formato dateTime"),
    author: z.array(ref).min(1), title: texto, encounter: ref.optional(), custodian: ref.optional(),
    section: z.array(z.object({ title: texto, entry: z.array(ref).optional(), text: z.object({ status: texto, div: texto }).optional() })
      .refine((s) => !!s.text || !!s.entry?.length, "sección sin text ni entry (cmp-1)")).min(1),
  }),
  Patient: z.object({ identifier: z.array(ident).min(1), gender: z.enum(["male", "female", "other", "unknown"]).optional(), birthDate: z.string().regex(FECHA, "formato date").optional() }),
  Practitioner: z.object({ name: z.array(z.object({ text: texto })).min(1) }),
  Organization: z.object({ identifier: z.array(ident).min(1), name: texto }),
  Encounter: z.object({ status: texto, class: coding, subject: ref, period: z.object({ start: z.string().regex(FECHA_HORA, "formato dateTime") }), serviceProvider: ref.optional() }),
  Condition: z.object({ code: concepto, subject: ref }),
  Procedure: z.object({ status: texto, code: concepto, subject: ref }),
};

/** Todas las `reference` (recursivo) para comprobar que existen dentro del Bundle. */
const referencias = (v: unknown): string[] =>
  Array.isArray(v) ? v.flatMap(referencias)
    : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => (k === "reference" && typeof x === "string" ? [x] : referencias(x))) : [];

export function validarRda(b: unknown): { ok: true } | { ok: false; errores: string[] } {
  const errores: string[] = [];
  const e = z.object({
    resourceType: z.literal("Bundle"), type: z.literal("document", "Bundle.type debe ser document"), identifier: ident, timestamp: z.string().regex(FECHA_HORA, "formato instant"),
    entry: z.array(z.object({ fullUrl: z.string().regex(URN, "fullUrl debe ser urn:uuid"), resource: z.object({ resourceType: texto }).passthrough() })).min(1),
  }).safeParse(b);
  if (!e.success) return { ok: false, errores: e.error.issues.map((i) => `${i.path.join(".") || "Bundle"}: ${i.message}`) };
  const { entry } = e.data;
  if (entry[0].resource.resourceType !== "Composition") errores.push("entry[0] debe ser la Composition (bdl-11)");
  const urls = entry.map((x) => x.fullUrl);
  if (new Set(urls).size !== urls.length) errores.push("fullUrl duplicado");
  entry.forEach((x, i) => {
    const esq = ESQUEMAS[x.resource.resourceType];
    if (!esq) return void errores.push(`entry[${i}]: tipo de recurso no admitido (${x.resource.resourceType})`);
    const r = esq.safeParse(x.resource);
    if (!r.success) errores.push(...r.error.issues.map((s) => `entry[${i}] ${x.resource.resourceType}.${s.path.join(".")}: ${s.message}`));
    for (const rf of referencias(x.resource)) if (!urls.includes(rf)) errores.push(`entry[${i}]: referencia sin resolver (${rf})`);
  });
  return errores.length ? { ok: false, errores } : { ok: true };
}

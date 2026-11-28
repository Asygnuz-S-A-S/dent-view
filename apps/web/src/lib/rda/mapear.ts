// Mapeo puro de una evolución firmada a un Bundle FHIR R4 de tipo document (RDA). Sin dependencias de Next ni Prisma.
// Validación estructural sobre FHIR R4 base; no usa perfiles oficiales de MinSalud.
import { createHash } from "node:crypto";

/** shortcut: URI no oficial, reemplazar cuando MinSalud publique perfiles */
export const SISTEMA_CUPS = "urn:dent-view:cups";
export const SISTEMA_CIE10 = "http://hl7.org/fhir/sid/icd-10";

export type EntradaRda = {
  prestador: { codigoPrestador: string | null; nombre: string; nit: string | null };
  paciente: { id: string; nombre: string; tipoDoc: string; numDoc: string; sexo: string | null; fechaNacimiento: Date | null };
  evolucion: {
    id: string; folio: number; firmadaEn: Date; motivoConsulta: string | null; hallazgos: string | null; procedimiento: string | null;
    plan: string | null; indicaciones: string | null; diagnosticos: { codigo: string; descripcion?: string | null }[];
    adendas: { texto: string; firmante: string; fecha: Date }[];
  };
  profesional: { id: string; nombre: string; tarjeta: string | null };
  orden: { id: string; numero: number } | null;
  cups: { codigo: string; descripcion: string }[];
};

export type RecursoFhir = { resourceType: string; id?: string; [k: string]: any };
export type BundleFhir = { resourceType: "Bundle"; type: "document"; identifier: { system: string; value: string }; timestamp: string; entry: { fullUrl: string; resource: RecursoFhir }[] };

export class ErrorMapeoRda extends Error {
  constructor(public faltan: string[]) { super(`Faltan datos para el RDA: ${faltan.join(", ")}`); }
}

/** UUID con forma v4 derivado de forma determinista. */
export function uuidDe(semilla: string): string {
  const h = createHash("sha256").update(semilla).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${"89ab"[parseInt(h[16], 16) % 4]}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
export const escaparXhtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const GENERO: Record<string, string> = { H: "male", M: "female", I: "other" };
const fechaDia = (d: Date) => d.toISOString().slice(0, 10);

export function mapearRda(e: EntradaRda, ahora: Date): BundleFhir {
  const faltan: string[] = [];
  if (!e.prestador.codigoPrestador) faltan.push("el código del prestador (REPS) en Integraciones > Facturación");
  if (!e.evolucion.diagnosticos.length) faltan.push("al menos un diagnóstico CIE-10");
  if (!e.paciente.numDoc.trim()) faltan.push("el documento del paciente");
  if (faltan.length) throw new ErrorMapeoRda(faltan);

  const u = (tipo: string, i = 0) => `urn:uuid:${uuidDe(`${e.evolucion.id}|${tipo}|${i}`)}`;
  const ref = (fullUrl: string) => ({ reference: fullUrl });
  const [comp, pac, prof, org, enc] = [u("Composition"), u("Patient"), u("Practitioner"), u("Organization"), u("Encounter")];
  const conds = e.evolucion.diagnosticos.map((_, i) => u("Condition", i));
  const procs = e.cups.map((_, i) => u("Procedure", i));

  const ev = e.evolucion;
  const bloques = [["Motivo de consulta", ev.motivoConsulta], ["Hallazgos", ev.hallazgos], ["Procedimiento", ev.procedimiento], ["Plan", ev.plan], ["Indicaciones", ev.indicaciones]] as const;
  const html = [
    ...bloques.flatMap(([t, x]) => (x ? [`<p><b>${t}:</b> ${escaparXhtml(x)}</p>`] : [])),
    ...ev.adendas.map((a) => `<p><b>Adenda (${escaparXhtml(a.firmante)}, ${fechaDia(a.fecha)}):</b> ${escaparXhtml(a.texto)}</p>`),
  ].join("") || "<p>Sin nota clínica</p>";

  const secciones = [
    { title: "Diagnósticos", entry: conds.map(ref) },
    ...(procs.length ? [{ title: "Procedimientos", entry: procs.map(ref) }] : []),
    { title: "Nota clínica", text: { status: "generated", div: `<div xmlns="http://www.w3.org/1999/xhtml">${html}</div>` } },
  ];
  const doc = { system: `urn:dent-view:tipo-documento:${e.paciente.tipoDoc}`, value: e.paciente.numDoc };
  const recursos: [string, RecursoFhir][] = [
    [comp, {
      resourceType: "Composition", status: "final",
      type: { coding: [{ system: "http://loinc.org", code: "11506-3", display: "Progress note" }] },
      subject: ref(pac), encounter: ref(enc), date: ev.firmadaEn.toISOString(), author: [ref(prof)], title: "Resumen Digital de Atención", custodian: ref(org), section: secciones,
    }],
    [pac, { resourceType: "Patient", identifier: [doc], name: [{ text: e.paciente.nombre }], gender: GENERO[e.paciente.sexo ?? ""] ?? "unknown", ...(e.paciente.fechaNacimiento ? { birthDate: fechaDia(e.paciente.fechaNacimiento) } : {}) }],
    [prof, { resourceType: "Practitioner", name: [{ text: e.profesional.nombre }], ...(e.profesional.tarjeta ? { identifier: [{ system: "urn:dent-view:tarjeta-profesional", value: e.profesional.tarjeta }] } : {}) }],
    [org, { resourceType: "Organization", identifier: [{ system: "urn:dent-view:reps", value: e.prestador.codigoPrestador! }], name: e.prestador.nombre }],
    [enc, { resourceType: "Encounter", status: "finished", class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "AMB", display: "ambulatory" }, subject: ref(pac), period: { start: ev.firmadaEn.toISOString() }, serviceProvider: ref(org) }],
    ...ev.diagnosticos.map((d, i): [string, RecursoFhir] => [conds[i], { resourceType: "Condition", code: { coding: [{ system: SISTEMA_CIE10, code: d.codigo, ...(d.descripcion ? { display: d.descripcion } : {}) }] }, subject: ref(pac), encounter: ref(enc) }]),
    ...e.cups.map((c, i): [string, RecursoFhir] => [procs[i], { resourceType: "Procedure", status: "completed", code: { coding: [{ system: SISTEMA_CUPS, code: c.codigo, display: c.descripcion }] }, subject: ref(pac), encounter: ref(enc) }]),
  ];
  return {
    resourceType: "Bundle", type: "document", identifier: { system: "urn:ietf:rfc:3986", value: u("Bundle") }, timestamp: ahora.toISOString(),
    entry: recursos.map(([fullUrl, resource]) => ({ fullUrl, resource: { ...resource, id: fullUrl.slice(9) } })),
  };
}

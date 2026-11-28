import type { EntradaRda } from "./mapear";

export const entrada = (o: Partial<EntradaRda> = {}): EntradaRda => ({
  prestador: { codigoPrestador: "110010000101", nombre: "Centro Demo", nit: "900123456" },
  paciente: { id: "p1", nombre: "Ana Prueba", tipoDoc: "CC", numDoc: "1000000001", sexo: "M", fechaNacimiento: new Date("1990-05-04") },
  evolucion: {
    id: "ev1", folio: 3, firmadaEn: new Date("2026-11-28T14:00:00Z"), motivoConsulta: "Dolor", hallazgos: "Caries", procedimiento: null, plan: null, indicaciones: null,
    diagnosticos: [{ codigo: "K021", descripcion: "Caries de la dentina" }], adendas: [{ texto: "Aclaración", firmante: "Dra. Demo", fecha: new Date("2026-11-28T16:00:00Z") }],
  },
  profesional: { id: "u1", nombre: "Dra. Demo", tarjeta: "TP123" },
  orden: { id: "o1", numero: 7 },
  cups: [{ codigo: "890203", descripcion: "Consulta" }],
  ...o,
});

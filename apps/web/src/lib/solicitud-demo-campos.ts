// Constantes y tipos de la solicitud de demo que usan los componentes cliente: sin zod, para que /demo no lo arrastre (la sonda Function("") de zod viola la CSP).
import type { TipoCentro } from "./tipo-centro";

/** Campo señuelo oculto: una persona no lo llena, un bot sí. */
export const CAMPO_TRAMPA = "sitio_web";

export const CAMPOS = ["nombre", "centro", "tipoCentro", "ciudad", "celular", "correo", "mensaje", "consentimiento"] as const;
export type Campo = (typeof CAMPOS)[number];

export type Beneficio = { id: string; pestana: string; titulo: string; texto: string; captura: string; movil?: boolean; tipo?: TipoCentro };
export const BENEFICIOS: Beneficio[] = [
  { id: "radiologico", pestana: "Radiológico", titulo: "Tus remitentes piden, reciben y vuelven", texto: "Órdenes, informes y entrega de resultados por enlace en un solo lugar, con seguimiento de cada doctor que te remite.", captura: "informe", tipo: "CENTRO_RADIOLOGICO" },
  { id: "clinica", pestana: "Clínica y consultorio", titulo: "Menos papeleo, más pacientes atendidos", texto: "Agenda, historia clínica, evolución y facturación conectadas para que tu equipo dedique el tiempo a quien está en la silla.", captura: "agenda", tipo: "CLINICA_ODONTOLOGICA" },
  { id: "particular", pestana: "Odontólogo particular", titulo: "Tu consultorio completo en el celular", texto: "Pacientes, estudios, agenda y cobros desde el teléfono, sin instalar nada ni depender de un computador.", captura: "portada-movil", movil: true, tipo: "ODONTOLOGO_PARTICULAR" },
  { id: "laboratorio", pestana: "Laboratorio", titulo: "Cada trabajo a la vista", texto: "Trabajos por odontólogo cliente, etapas de producción y cartera sin hojas de cálculo.", captura: "laboratorio", tipo: "LABORATORIO_DENTAL" },
  { id: "gerencia", pestana: "Gerencia", titulo: "RIPS, facturas y licencias en un solo tablero", texto: "Facturación electrónica, RIPS y obligaciones del centro en la misma plataforma.", captura: "factura-rips" },
];

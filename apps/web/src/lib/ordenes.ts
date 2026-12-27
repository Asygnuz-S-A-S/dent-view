// Lógica pura de órdenes de remisión.
import type { Prisma } from "@dent-view/db";
import { GESTION, MEDICOS } from "./roles";
import { moduloHabilitado, type TipoCentro } from "./tipo-centro";

export const ESTADOS_ORDEN = ["SOLICITADA", "AGENDADA", "TOMADA", "INFORMADA", "ENTREGADA", "CANCELADA"] as const;
export type EstadoOrden = (typeof ESTADOS_ORDEN)[number];

export const ETIQUETA_ESTADO_ORDEN: Record<EstadoOrden, string> = {
  SOLICITADA: "Solicitada",
  AGENDADA: "Agendada",
  TOMADA: "Estudio tomado",
  INFORMADA: "Con informe",
  ENTREGADA: "Entregada",
  CANCELADA: "Cancelada",
};

/** Para frases («Marcar como tomada», «Orden tomada»): las insignias no sirven como verbo. */
export const PARTICIPIO_ESTADO_ORDEN: Record<EstadoOrden, string> = {
  SOLICITADA: "solicitada",
  AGENDADA: "agendada",
  TOMADA: "tomada",
  INFORMADA: "informada",
  ENTREGADA: "entregada",
  CANCELADA: "cancelada",
};

export const VARIANTE_ESTADO_ORDEN: Record<EstadoOrden, "default" | "secondary" | "outline" | "destructive"> = {
  SOLICITADA: "outline",
  AGENDADA: "secondary",
  TOMADA: "secondary",
  INFORMADA: "default",
  ENTREGADA: "default",
  CANCELADA: "destructive",
};

const AVANCE: Partial<Record<EstadoOrden, EstadoOrden>> = {
  SOLICITADA: "AGENDADA",
  AGENDADA: "TOMADA",
  TOMADA: "INFORMADA",
  INFORMADA: "ENTREGADA",
};
const CANCELABLES: EstadoOrden[] = ["SOLICITADA", "AGENDADA", "TOMADA"];

export const siguienteEstado = (e: EstadoOrden) => AVANCE[e] ?? null;

export function transicionValida(de: EstadoOrden, a: EstadoOrden) {
  if (a === "CANCELADA") return CANCELABLES.includes(de);
  return AVANCE[de] === a || (de === "SOLICITADA" && a === "TOMADA"); // paciente que llega sin cita
}

export type InformeOrden = "ninguno" | "borrador" | "emitido" | "correccion";
/** Citas activas (sin canceladas ni no asistidas): "hoy" incluye las pasadas; `el` es la próxima, si todas son futuras. */
export type CitaOrden = "ninguna" | "hoy" | { el: string };
export type AccionOrden = "agendar" | "marcar" | "redactar" | "continuar" | "ver" | "entregar" | "cobrar";
export type DatosPaso = {
  estado: EstadoOrden;
  rol: string;
  tipoCentro: TipoCentro;
  cita: CitaOrden;
  informe: InformeOrden;
  entrega: "DIGITAL" | "IMPRESA";
  tieneEnlace: boolean;
  facturada: boolean;
};

/**
 * Qué sigue en la orden y para quién. `accion` es la principal; si no hay, `espera` dice qué falta.
 * `transicion` es el estado al que se puede pasar a mano; `cobro`, si va «Crear cuenta de cobro» como secundaria.
 */
export function siguientePaso({ estado, rol, tipoCentro, cita, informe, entrega, tieneEnlace, facturada }: DatosPaso) {
  const remitente = rol === "doctor_remitente";
  const gestion = (GESTION as readonly string[]).includes(rol);
  const medico = (MEDICOS as readonly string[]).includes(rol);
  const sinCobrar = gestion && !facturada && estado !== "CANCELADA";
  const citaFutura = estado === "AGENDADA" && typeof cita === "object" && moduloHabilitado(tipoCentro, "agenda");
  // Con agenda, «agendada» la pone la cita; a mano solo se registra al paciente atendido sin cita.
  const sinCita = estado === "SOLICITADA" && moduloHabilitado(tipoCentro, "agenda");
  const transicion = remitente || citaFutura ? null : sinCita ? "TOMADA" : siguienteEstado(estado);
  const paso = (accion: AccionOrden | null, espera: string | null = null) => ({ accion, espera, transicion, cobro: sinCobrar && accion !== "cobrar" });
  const manual = () => paso(remitente ? null : "marcar");

  switch (estado) {
    case "CANCELADA":
      return paso(null);
    case "ENTREGADA":
      if (gestion) return paso(facturada ? null : "cobrar");
      return paso(informe === "emitido" ? "ver" : null);
    case "SOLICITADA":
    case "AGENDADA":
      if (!moduloHabilitado(tipoCentro, "agenda")) return manual(); // laboratorio: sin agenda
      if (estado === "SOLICITADA" || cita === "ninguna") {
        if (remitente) return paso(null);
        return gestion ? paso("agendar") : paso(null, "Falta agendar");
      }
      return cita === "hoy" ? manual() : paso(null, remitente ? null : `Cita el ${cita.el}`);
    default: // TOMADA e INFORMADA
      if (!moduloHabilitado(tipoCentro, "informes")) return manual();
      if (informe === "emitido") {
        if (estado === "TOMADA") return paso(remitente ? "ver" : "marcar");
        if (!gestion) return paso("ver");
        return paso(entrega === "DIGITAL" && !tieneEnlace ? "entregar" : "marcar");
      }
      // En corrección el remitente conserva la versión emitida anterior.
      if (remitente) return paso(estado === "INFORMADA" && informe === "correccion" ? "ver" : null);
      if (estado === "INFORMADA" && informe === "ninguno") return paso(rol === "especialista" ? "redactar" : "marcar");
      if (medico) return paso(informe === "ninguno" ? "redactar" : "continuar");
      if (informe === "correccion") return paso(null, "Informe en corrección");
      return paso(null, estado === "TOMADA" ? "Falta el informe" : "Informe en borrador");
  }
}

/** Por agendar: solicitada, o agendada que se quedó sin cita viva (cancelada o no asistida no cuenta). */
export const filtroPorAgendar = (organizationId: string) => ({
  organizationId,
  OR: [{ estado: "SOLICITADA" }, { estado: "AGENDADA", citas: { none: { estado: { notIn: ["CANCELADA", "NO_ASISTIO"] } } } }],
}) satisfies Prisma.OrdenWhereInput;

export const numeroOrden = (n: number) => `#${String(n).padStart(4, "0")}`;

/**
 * Interpreta un texto de búsqueda como n.º de orden ("#0028", "28"). Devuelve null si no es un entero
 * que quepa en el INT de la BD: una cédula de 10 dígitos puede superar ese tope y rompería la consulta.
 */
export function numeroDeBusqueda(texto: string): number | null {
  const n = Number(texto.replace("#", ""));
  return Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null;
}

/** Cuadrantes FDI (permanentes) en el orden de la ficha: 18→11 | 21→28, 48→41 | 31→38. */
export const CUADRANTES_FDI = [
  [18, 17, 16, 15, 14, 13, 12, 11],
  [21, 22, 23, 24, 25, 26, 27, 28],
  [48, 47, 46, 45, 44, 43, 42, 41],
  [31, 32, 33, 34, 35, 36, 37, 38],
].map((c) => c.map(String));

/**
 * Ejecuta `crear` (que debe calcular máx+1 y guardar en una transacción nueva) y reintenta si choca el
 * unique (organizationId, numero) por una creación concurrente (Prisma P2002).
 */
export async function conReintentoNumero<T>(crear: () => Promise<T>, intentos = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await crear();
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002" || i >= intentos) throw e;
    }
  }
}

/** Servicios que se piden por diente (periapicales y parciales). */
export const usaDientes = (s: { categoria: string; nombre: string }) =>
  s.categoria === "ESTUDIO_2D" && /periapical|parcial/i.test(s.nombre);

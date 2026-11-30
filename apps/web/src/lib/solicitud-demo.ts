// Solicitud de demo de la landing: validación pura (sin I/O) para poder probarla. El guardado vive en app/(publico)/demo/actions.ts.
import { z } from "zod";
import { TIPOS_CENTRO } from "./tipo-centro";
import { CAMPO_TRAMPA, CAMPOS, type Campo } from "./solicitud-demo-campos";

/** Súbela si cambia el texto de /privacidad: queda guardada con cada consentimiento. */
export const VERSION_AVISO = "2026-12-01";
const texto = (min: number, max: number, que: string) =>
  z.string().trim().min(min, `Escribe ${que}`).max(max, `Máximo ${max} caracteres`).refine((v) => !/[<>]/.test(v), "No uses los signos < o >");

const esquema = z.object({
  nombre: texto(2, 80, "tu nombre"),
  centro: texto(2, 120, "el nombre de tu centro"),
  tipoCentro: z.enum(TIPOS_CENTRO, "Elige el tipo de centro"),
  ciudad: texto(2, 80, "tu ciudad"),
  // Celular colombiano: se quitan los no dígitos y el prefijo 57 (mismo criterio que numeroWhatsapp).
  celular: z.string().transform((v) => v.replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, "")).refine((v) => /^3\d{9}$/.test(v), "Escribe un celular colombiano de 10 dígitos, p. ej. 300 123 4567"),
  correo: z.string().trim().toLowerCase().max(254, "Máximo 254 caracteres").pipe(z.email("Escribe un correo válido, p. ej. nombre@centro.com")),
  // Se permite <>: React lo escapa al mostrarlo.
  mensaje: z.string().trim().max(1000, "Máximo 1000 caracteres").optional(),
  consentimiento: z.literal("on", "Debes aceptar el aviso de privacidad para continuar"),
});
export type DatosSolicitud = z.output<typeof esquema>;

export type ResultadoValidacion =
  | { ok: true; datos: DatosSolicitud }
  | { ok: false; errores: Partial<Record<Campo, string>>; valores: Partial<Record<Campo, string>> };

const leer = (fd: FormData, c: string) => { const v = fd.get(c); return typeof v === "string" ? v : ""; };

export function validarSolicitud(fd: FormData): ResultadoValidacion {
  const valores = Object.fromEntries(CAMPOS.map((c) => [c, leer(fd, c)])) as Record<Campo, string>;
  const p = esquema.safeParse({ ...valores, mensaje: valores.mensaje || undefined });
  if (p.success) return { ok: true, datos: p.data };
  const errores: Partial<Record<Campo, string>> = {};
  for (const i of p.error.issues) { const c = i.path[0] as Campo; errores[c] ??= i.message; }
  // Orden de los campos del formulario (el primero con error recibe el foco).
  return { ok: false, errores: Object.fromEntries(CAMPOS.filter((c) => errores[c]).map((c) => [c, errores[c]!])), valores };
}

export const esBot = (fd: FormData) => leer(fd, CAMPO_TRAMPA) !== "";

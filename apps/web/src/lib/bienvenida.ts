export type PasoBienvenida = "bienvenida" | "clave" | "mfa" | "respaldo" | "listo";

/** Pasos del primer ingreso: la clave solo si es temporal, y 2FA + respaldo solo si es obligatorio y aún no está activo. */
export function pasosBienvenida(a: { debeCambiarClave: boolean; debeMfa: boolean }): PasoBienvenida[] {
  return ["bienvenida", ...(a.debeCambiarClave ? ["clave" as const] : []), ...(a.debeMfa ? ["mfa" as const, "respaldo" as const] : []), "listo"];
}

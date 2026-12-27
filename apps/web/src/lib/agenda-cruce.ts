/** Violación de la restricción de no cruce de la BD (SQLSTATE 23P01): se informa como cualquier otro cruce. */
const textoError = (e: unknown) => [e instanceof Error ? e.message : "", String((e as { code?: unknown })?.code ?? ""), JSON.stringify((e as { meta?: unknown })?.meta ?? "")].join(" ");

export function esCruceDeCitas(e: unknown): boolean {
  const txt = textoError(e);
  return /23P01|exclusion constraint|Cita_sin_cruce_/i.test(txt);
}

/**
 * La transacción perdió contra otra simultánea (deadlock/conflicto de escritura), p. ej. dos altas al mismo hueco a la vez.
 * Prisma responde P2034; en SQL directo (los bloqueos FOR UPDATE) el 40P01 de Postgres llega dentro de un P2010.
 */
export const esConflictoDeEscritura = (e: unknown): boolean => (e as { code?: unknown })?.code === "P2034" || /40P01|deadlock detected/i.test(textoError(e));

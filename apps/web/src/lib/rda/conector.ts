// Marco de conectores del RDA hacia la plataforma IHCE. Sin dependencias de Next. Por defecto no hay red (conector desactivado).
// Agregar un conector = un archivo en ./conectores + una línea en ./registro.ts (ver docs/integraciones/rda-fhir.md).
import type { BundleFhir } from "./mapear";

export type ResultadoEnvioRda = { ok: boolean; mensaje: string; idExterno?: string };
export interface ConectorRda {
  clave: string;
  nombre: string;
  /** false = no sale nada a la red. */
  activo: boolean;
  enviar(b: BundleFhir): Promise<ResultadoEnvioRda>;
}

/** Hosts IHCE permitidos. Los conectores reales deben llamar con llamarApi(HOSTS_IHCE, …) de lib/fe/proveedor.ts (https, host fijo, sin redirecciones: anti-SSRF). */
export const HOSTS_IHCE: ReadonlySet<string> = new Set();
export const MENSAJE_DESACTIVADO = "desactivado: faltan credenciales del prestador";

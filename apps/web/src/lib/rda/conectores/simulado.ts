import { createHash } from "node:crypto";
import type { ConectorRda } from "../conector";

/** Solo para desarrollo: acepta todo sin red. Lo habilita registro.ts con RDA_SIMULADO=1 en localhost. */
export const simulado: ConectorRda = {
  clave: "SIMULADO", nombre: "Simulado (solo local)", activo: true,
  enviar: async (b) => ({ ok: true, mensaje: "Simulado: no se envió a ningún sistema", idExterno: `sim-${createHash("sha256").update(JSON.stringify(b)).digest("hex").slice(0, 16)}` }),
};

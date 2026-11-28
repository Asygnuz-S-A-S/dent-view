import { MENSAJE_DESACTIVADO, type ConectorRda } from "../conector";

/** Conector por defecto: nunca llama a la red. */
export const desactivado: ConectorRda = {
  clave: "DESACTIVADO", nombre: "Desactivado", activo: false,
  enviar: async () => ({ ok: false, mensaje: MENSAJE_DESACTIVADO }),
};

// Normalización de texto sin dependencias de servidor (la usan el cliente y la búsqueda SQL).
export const CON_TILDE = "áéíóúüñÁÉÍÓÚÜÑ";
export const SIN_TILDE = "aeiouunAEIOUUN";

/** Texto sin tildes (ñ → n) para comparar o armar patrones. No cambia mayúsculas. */
export const sinTildes = (texto: string) => [...texto].map((c) => { const i = CON_TILDE.indexOf(c); return i < 0 ? c : SIN_TILDE[i]!; }).join("");

/** Minúsculas, sin tildes y sin espacios sobrantes: "Gómez Niño" → "gomez nino". */
export const normalizar = (texto: string) => sinTildes(texto).trim().toLowerCase();

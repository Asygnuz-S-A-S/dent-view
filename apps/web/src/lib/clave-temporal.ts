import { randomInt } from "node:crypto";

/** Sin 0/O, 1/l/I: la clave se lee y se dicta sin confusiones. */
export const ALFABETO_CLAVE = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
export const LARGO_CLAVE = 16;

/** Clave temporal aleatoria fuerte (CSPRNG); el servidor solo la muestra una vez. */
export function generarClaveTemporal(): string {
  return Array.from({ length: LARGO_CLAVE }, () => ALFABETO_CLAVE[randomInt(ALFABETO_CLAVE.length)]).join("");
}

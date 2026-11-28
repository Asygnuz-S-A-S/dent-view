import { esLocal } from "../fe/proveedor";
import type { ConectorRda } from "./conector";
import { desactivado } from "./conectores/desactivado";
import { simulado } from "./conectores/simulado";

const LISTA: ConectorRda[] = [desactivado, simulado];
/** Registro vivo (las pruebas pueden agregar un conector falso con registrar()). */
const CONECTORES = new Map<string, ConectorRda>(LISTA.map((c) => [c.clave, c]));
export const registrar = (c: ConectorRda) => void CONECTORES.set(c.clave, c);
export const quitar = (clave: string) => void CONECTORES.delete(clave);

const simuladoPermitido = () => process.env.RDA_SIMULADO === "1" && esLocal();
/** Conector en uso: el simulado solo en localhost con RDA_SIMULADO=1; si no, el desactivado. */
export const conectorRda = (): ConectorRda => (simuladoPermitido() && CONECTORES.get("SIMULADO")) || desactivado;

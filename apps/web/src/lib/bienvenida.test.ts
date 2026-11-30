import { describe, expect, it } from "vitest";
import { pasosBienvenida } from "./bienvenida";

describe("pasosBienvenida", () => {
  it("usuario nuevo con clave temporal y MFA obligatorio", () => {
    expect(pasosBienvenida({ debeCambiarClave: true, debeMfa: true })).toEqual(["bienvenida", "clave", "mfa", "respaldo", "listo"]);
  });
  it("con clave propia solo pide el 2FA", () => {
    expect(pasosBienvenida({ debeCambiarClave: false, debeMfa: true })).toEqual(["bienvenida", "mfa", "respaldo", "listo"]);
  });
  it("solo clave temporal", () => {
    expect(pasosBienvenida({ debeCambiarClave: true, debeMfa: false })).toEqual(["bienvenida", "clave", "listo"]);
  });
});

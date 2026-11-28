import { afterEach, describe, expect, it, vi } from "vitest";
import { MENSAJE_DESACTIVADO } from "./conector";
import { entrada } from "./fixture";
import { mapearRda } from "./mapear";
import { conectorRda } from "./registro";

const bundle = () => mapearRda(entrada(), new Date("2026-11-28T15:00:00Z"));
afterEach(() => vi.unstubAllEnvs());

describe("conectorRda", () => {
  const casos: [string, Record<string, string>, string][] = [
    ["sin variable: desactivado", { BETTER_AUTH_URL: "http://localhost:3000" }, "DESACTIVADO"],
    ["variable en URL pública: desactivado", { RDA_SIMULADO: "1", BETTER_AUTH_URL: "https://app.ejemplo.com" }, "DESACTIVADO"],
    ["variable en localhost: simulado", { RDA_SIMULADO: "1", BETTER_AUTH_URL: "http://localhost:3000" }, "SIMULADO"],
  ];
  it.each(casos)("%s (sin llamar a fetch)", async (_n, env, clave) => {
    vi.stubEnv("RDA_SIMULADO", "");
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    const f = vi.spyOn(globalThis, "fetch");
    const c = conectorRda();
    expect(c.clave).toBe(clave);
    const r = await c.enviar(bundle());
    expect(r.ok).toBe(clave === "SIMULADO");
    if (clave === "DESACTIVADO") expect(r.mensaje).toBe(MENSAJE_DESACTIVADO);
    expect(f).not.toHaveBeenCalled();
    f.mockRestore();
  });
});

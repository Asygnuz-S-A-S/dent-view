import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const enviar = vi.fn();
vi.mock("./conectores", () => ({ conectores: { CORREO: { enviar: (...a: unknown[]) => enviar(...a) } } }));
import { avisarSolicitudDemo } from "./solicitud-demo-aviso";

beforeEach(() => { enviar.mockReset(); vi.spyOn(console, "info").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("avisarSolicitudDemo", () => {
  it("sin la variable no envía ni lanza", async () => {
    vi.stubEnv("CORREO_SOLICITUDES_DEMO", "");
    await avisarSolicitudDemo("x1");
    expect(enviar).not.toHaveBeenCalled();
  });
  it("con la variable envía asunto fijo y cuerpo sin datos del visitante", async () => {
    vi.stubEnv("CORREO_SOLICITUDES_DEMO", "ventas@dentview.local");
    enviar.mockResolvedValue({});
    await avisarSolicitudDemo("x1");
    expect(enviar).toHaveBeenCalledTimes(1);
    const m = enviar.mock.calls[0]![0] as { para: string; asunto: string; cuerpo: string };
    expect(m.asunto).toBe("Nueva solicitud de demo");
    expect(m.cuerpo).toContain("/plataforma");
    expect(m.cuerpo).not.toContain("x1");
  });
  it("si enviar rechaza no lanza", async () => {
    vi.stubEnv("CORREO_SOLICITUDES_DEMO", "ventas@dentview.local");
    enviar.mockRejectedValue(new Error("smtp"));
    await expect(avisarSolicitudDemo("x1")).resolves.toBeUndefined();
  });
});

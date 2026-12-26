import { beforeEach, describe, expect, it, vi } from "vitest";
import { CABECERA_FIRMA, CABECERA_MARCA, firmarEntrada } from "@/lib/integraciones/entrada";
import { POST } from "./route";

const { vinculo, evento } = vi.hoisted(() => ({
  vinculo: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
  evento: { create: vi.fn() },
}));
vi.mock("@dent-view/db", () => ({
  prisma: { vinculoExterno: vinculo, evento, integracion: { findUnique: async () => ({ id: "i1", organizationId: "org", activa: true, secretoEntrada: "cifrado" }) } },
}));
vi.mock("@/lib/cifrado", () => ({ secretoCifrado: () => "k", descifrar: () => "secreto" }));
vi.mock("@/lib/integraciones/sincronizar", () => ({ aplicarCita: vi.fn(), aplicarPaciente: vi.fn(), conteosVacios: () => ({ omitidos: 0 }) }));

const cuerpo = JSON.stringify({ id: "ev1", tipo: "paciente", datos: {} });
function enviar(ip = "10.0.0.1", firma?: string) {
  const marca = String(Math.floor(Date.now() / 1000));
  const headers = { "x-forwarded-for": ip, [CABECERA_MARCA]: marca, [CABECERA_FIRMA]: firma ?? firmarEntrada("secreto", marca, cuerpo) };
  return POST(new Request("http://localhost/x", { method: "POST", headers, body: cuerpo }), { params: Promise.resolve({ integracionId: "i1" }) });
}
const duplicada = Object.assign(new Error("duplicada"), { code: "P2002" });

describe("webhook de entrada", () => {
  beforeEach(() => vi.resetAllMocks());

  it("121 firmas inválidas desde IP distintas no bloquean una válida", async () => {
    for (let i = 0; i < 121; i++) expect((await enviar(`192.168.0.${i}`, "sha256=mala")).status).toBe(401);
    expect((await enviar()).status).toBe(200);
  });

  it("reclama como en_curso y lo marca terminado", async () => {
    expect((await enviar()).status).toBe(200);
    expect(vinculo.create.mock.calls[0]![0].data.idInterno).toBe("en_curso");
    expect(vinculo.updateMany.mock.calls[0]![0].data).toEqual({ idInterno: "-" });
  });

  it("repetido: en curso → 409; terminado → 200 duplicado", async () => {
    vinculo.create.mockRejectedValue(duplicada);
    vinculo.findUnique.mockResolvedValue({ idInterno: "en_curso", creadoEn: new Date() });
    expect((await enviar()).status).toBe(409);
    vinculo.findUnique.mockResolvedValue({ idInterno: "-", creadoEn: new Date() });
    const r = await enviar();
    expect([r.status, await r.json()]).toEqual([200, { ok: true, duplicado: true }]);
    expect(evento.create).not.toHaveBeenCalled();
  });

  it("en curso hace más de 5 minutos: se retoma una sola vez", async () => {
    const creadoEn = new Date(Date.now() - 5 * 60_000);
    vinculo.create.mockRejectedValue(duplicada);
    vinculo.findUnique.mockResolvedValue({ idInterno: "en_curso", creadoEn });
    vinculo.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 });
    expect((await enviar()).status).toBe(200);
    expect(vinculo.updateMany.mock.calls[0]![0].where.creadoEn).toEqual(creadoEn);
    expect(evento.create).toHaveBeenCalledTimes(1);
    vinculo.updateMany.mockResolvedValue({ count: 0 });
    expect((await enviar()).status).toBe(409);
  });

  it("al fallar solo libera su propio reclamo, nuevo o retomado", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    evento.create.mockRejectedValue(new Error("bd"));
    vinculo.deleteMany.mockResolvedValue({ count: 1 });
    await enviar();
    expect(vinculo.deleteMany.mock.calls[0]![0].where.creadoEn).toBe(vinculo.create.mock.calls[0]![0].data.creadoEn);
    vinculo.create.mockRejectedValue(duplicada);
    vinculo.findUnique.mockResolvedValue({ idInterno: "en_curso", creadoEn: new Date(0) });
    vinculo.updateMany.mockResolvedValue({ count: 1 });
    await enviar();
    expect(vinculo.deleteMany.mock.calls[1]![0].where.creadoEn).toBe(vinculo.updateMany.mock.calls[0]![0].data.creadoEn);
  });

  it("si falla y tampoco se puede liberar, queda en el log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    evento.create.mockRejectedValue(new Error("bd"));
    vinculo.deleteMany.mockRejectedValue(new Error("bd"));
    expect((await enviar()).status).toBe(500);
    expect(log).toHaveBeenCalled();
  });
});

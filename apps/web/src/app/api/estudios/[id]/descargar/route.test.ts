import { describe, expect, it, vi } from "vitest";

vi.mock("@dent-view/db", () => ({ prisma: { estudio: { findFirst: async () => ({ id: "E1", organizationId: "O1", orthancId: "x" }) } } }));
vi.mock("@/lib/sesion", () => ({ contextoActivo: async () => ({ usuario: { id: "U1" }, organizationId: "O1", rol: "owner" }) }));
vi.mock("@/lib/acceso", () => ({ puedeDescargarEstudio: () => true }));
vi.mock("@/lib/entrega-estudio", () => ({ nombreZip: () => "e.zip" }));
vi.mock("@/lib/eventos", () => ({ registrarEvento: async () => { throw new Error("sin evento"); } }));

const { GET } = await import("./route");

describe("GET descargar estudio", () => {
  it("si falla la auditoría cancela el flujo de Orthanc y responde 502", async () => {
    vi.stubEnv("ORTHANC_URL", "http://orthanc");
    const cancel = vi.fn();
    vi.stubGlobal("fetch", async () => new Response(new ReadableStream({ cancel })));
    const r = await GET(new Request("http://x"), { params: Promise.resolve({ id: "E1" }) });
    expect(r.status).toBe(502);
    expect(cancel).toHaveBeenCalledOnce();
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const findFirst = vi.fn();
const contextoActivo = vi.fn();
vi.mock("@dent-view/db", () => ({ prisma: { estudio: { findFirst: (a: unknown) => findFirst(a) } } }));
vi.mock("@/lib/sesion", () => ({ contextoActivo: () => contextoActivo() }));
vi.mock("@/lib/captura-dicom", () => ({ capturaDeSerie: async () => Buffer.from([0xff, 0xd8, 0xff]) }));
vi.mock("@/lib/imagenes-servidor", () => ({ sinCache: { "Cache-Control": "private, no-store" } }));

const { GET } = await import("./route");
const pedir = () => GET(new Request("http://x/api/estudios/e1/captura"), { params: Promise.resolve({ id: "e1" }) });
const como = (rol: string) => contextoActivo.mockResolvedValue({ rol, organizationId: "org1", usuario: { id: "u1" } });

describe("captura de un estudio", () => {
  beforeEach(() => { findFirst.mockReset(); findFirst.mockResolvedValue({ orthancId: "o1" }); });

  it("el doctor remitente ve la de su estudio, acotada por centro y doctor, sin caché", async () => {
    como("doctor_remitente");
    const r = await pedir();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(findFirst.mock.calls[0]![0].where).toEqual({ id: "e1", organizationId: "org1", doctorRemitenteId: "u1" });
  });

  it("estudio ajeno o de otro centro: 404", async () => {
    como("doctor_remitente");
    findFirst.mockResolvedValue(null);
    expect((await pedir()).status).toBe(404);
  });

  it("admin y especialista la ven; acotada solo por centro", async () => {
    for (const rol of ["admin_tenant", "especialista"]) {
      como(rol);
      expect((await pedir()).status, rol).toBe(200);
      expect(findFirst.mock.lastCall![0].where).toEqual({ id: "e1", organizationId: "org1" });
    }
  });

  it("sin sesión 401; recepción 403 sin consultar", async () => {
    contextoActivo.mockResolvedValue(null);
    expect((await pedir()).status).toBe(401);
    como("recepcion");
    expect((await pedir()).status).toBe(403);
    expect(findFirst).not.toHaveBeenCalled();
  });
});

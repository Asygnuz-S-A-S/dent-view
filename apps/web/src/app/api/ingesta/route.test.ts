import { beforeEach, describe, expect, it, vi } from "vitest";

const evento = vi.fn();
vi.mock("@dent-view/db", () => ({ prisma: { estudio: { findUnique: async () => null }, evento: { create: (a: unknown) => evento(a) } } }));
vi.mock("@/lib/ingesta-estacion", () => ({ autenticarEstacion: async () => ({ estacion: { id: "E1", organizationId: "O1" } }) }));

const { POST } = await import("./route");

let falla: "lectura" | "etiqueta" | null = null;
let borrados: string[] = [];
vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
  const ruta = url.replace("http://orthanc", "");
  if (ruta === "/instances") return Response.json([
    { ID: "i1", ParentStudy: "s1", Status: "Success" },
    { ID: "i2", ParentStudy: "s2", Status: "Success" },
    { ID: "vieja", ParentStudy: "s2", Status: "AlreadyStored" },
  ]);
  if (init?.method === "DELETE") { borrados.push(ruta); return Response.json({}); }
  // Falla solo el segundo estudio: el primero ya quedó etiquetado y no se toca.
  if (init?.method === "PUT") return new Response(null, { status: falla === "etiqueta" && ruta.includes("/s2/") ? 500 : 200 });
  if (falla === "lectura" && ruta === "/studies/s2") return new Response("error", { status: 500 });
  return Response.json({ Labels: [], MainDicomTags: { StudyInstanceUID: ruta } });
}));

const pedir = () => {
  const cuerpo = new Uint8Array(200);
  cuerpo.set([0x50, 0x4b, 0x03, 0x04]);
  return POST(new Request("http://x/api/ingesta", { method: "POST", headers: { "content-type": "application/zip" }, body: cuerpo }));
};

beforeEach(() => {
  vi.clearAllMocks();
  process.env.ORTHANC_URL = "http://orthanc";
  falla = null;
  borrados = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/ingesta: nada queda sin etiqueta", () => {
  it("200 y sin borrados cuando todo sale bien", async () => {
    expect((await pedir()).status).toBe(200);
    expect(borrados).toEqual([]);
  });
  it.each(["lectura", "etiqueta"] as const)("si falla la %s responde 502 y borra solo lo nuevo sin etiquetar", async (f) => {
    falla = f;
    expect((await pedir()).status).toBe(502);
    expect(borrados).toEqual(["/instances/i2"]);
    expect(evento).not.toHaveBeenCalled();
  });
});

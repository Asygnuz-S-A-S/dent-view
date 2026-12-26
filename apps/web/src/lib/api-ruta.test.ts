import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { rutaApi, type RespuestaApi } from "./api-ruta";

type Fila = { id: string; organizationId: string; clave: string; metodoRuta: string; estadoHttp: number; respuesta: unknown; creadoEn: Date };
const { filas, db } = vi.hoisted(() => {
  const filas = new Map<string, Fila>();
  let n = 0;
  const porId = (id: string) => [...filas].find(([, f]) => f.id === id);
  const db = {
    deleteMany: vi.fn(async ({ where }: { where: { id?: string } }) => {
      const hallada = where.id ? porId(where.id) : undefined;
      if (hallada) filas.delete(hallada[0]);
    }),
    findUnique: vi.fn(async ({ where }: { where: { organizationId_clave: { clave: string } } }) => filas.get(where.organizationId_clave.clave) ?? null),
    create: vi.fn(async ({ data }: { data: Omit<Fila, "id" | "creadoEn"> }) => {
      if (filas.has(data.clave)) throw Object.assign(new Error("duplicada"), { code: "P2002" });
      const fila = { ...data, id: `f${++n}`, creadoEn: new Date() };
      filas.set(data.clave, fila);
      return fila;
    }),
    updateMany: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Fila> }) => {
      Object.assign(porId(where.id)?.[1] ?? {}, data);
    }),
  };
  return { filas, db };
});

vi.mock("@dent-view/db", () => ({ prisma: { claveIdempotencia: db } }));
vi.mock("./api-auth", async (original) => ({
  ...(await original<typeof import("./api-auth")>()),
  autenticarApi: async () => ({ organizationId: "org", token: { id: "tok" } }),
}));

const post = (fn: () => Promise<RespuestaApi>) => {
  const ruta = rutaApi("ordenes:escribir", (c) => c.escribir(z.object({ a: z.number() }), fn));
  return () => ruta(new Request("http://localhost/api/v1/ordenes", { method: "POST", headers: { "idempotency-key": "k1" }, body: '{"a":1}' }));
};
const creada: RespuestaApi = { status: 201, body: { ok: 1 } };

describe("idempotencia en rutaApi", () => {
  beforeEach(() => filas.clear());

  it("dos POST simultáneos ejecutan fn una sola vez; el otro recibe 409 y luego se repite la respuesta", async () => {
    const fn = vi.fn(async () => creada);
    const enviar = post(fn);
    const res = await Promise.all([enviar(), enviar()]);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(res.map((r) => r.status).sort()).toEqual([201, 409]);
    const rechazada = res.find((r) => r.status === 409)!;
    expect(rechazada.headers.get("retry-after")).toBe("5");
    expect((await rechazada.json()).error.codigo).toBe("peticion_en_curso");
    const otra = await enviar();
    expect([otra.status, otra.headers.get("idempotent-replayed")]).toEqual([201, "true"]);
  });

  it("un reclamo abandonado hace más de 5 minutos se retoma", async () => {
    let soltar!: (r: RespuestaApi) => void;
    void post(() => new Promise((ok) => (soltar = ok)))();
    await vi.waitFor(() => expect(soltar).toBeDefined());
    const fn = vi.fn(async () => creada);
    expect((await post(fn)()).status).toBe(409);
    filas.get("k1")!.creadoEn = new Date(Date.now() - 5 * 60_000);
    expect((await post(fn)()).status).toBe(201);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("si fn falla o responde error, la clave se libera", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const [fallo, estado] of [[async () => Promise.reject(new Error("x")), 500], [async () => ({ status: 422, body: {} }), 422]] as const) {
      expect((await post(fallo)()).status).toBe(estado);
      expect(filas.size).toBe(0);
    }
    expect((await post(async () => creada)()).status).toBe(201);
  });

  it("si falla guardar la respuesta, se registra y se devuelve igual", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    db.updateMany.mockRejectedValueOnce(new Error("bd"));
    expect((await post(async () => creada)()).status).toBe(201);
    expect(log).toHaveBeenCalled();
  });
});

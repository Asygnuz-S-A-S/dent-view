import { beforeEach, describe, expect, it, vi } from "vitest";

const evento = vi.fn();
const borrarS3 = vi.fn();
const previa = { id: "M0", tipo: "FOTO", angulo: "FRENTE", claveS3: "previa.jpg", claveMiniatura: null };
const tx = { valoracionMedia: { deleteMany: vi.fn(), create: vi.fn() } };
vi.mock("@dent-view/db", () => ({
  prisma: { valoracionMedia: { findMany: async () => [previa], deleteMany: () => tx.valoracionMedia.deleteMany(), create: () => tx.valoracionMedia.create() }, $transaction: (f: ((t: typeof tx) => unknown) | unknown[]) => (typeof f === "function" ? f(tx) : Promise.all(f)) },
}));
vi.mock("@/lib/eventos", () => ({ registrarEvento: (...a: unknown[]) => evento(...a) }));
vi.mock("@/lib/imagenes-servidor", () => ({ borrarS3: (k: string) => borrarS3(k), guardarS3: vi.fn(), mismoOrigen: () => true }));
vi.mock("@/lib/imagenes-proceso", () => ({ procesarImagen: async () => ({ web: new Uint8Array(), thumb: new Uint8Array(), ancho: 1, alto: 1 }) }));
vi.mock("@/lib/valoraciones-servidor", () => ({ valoracionDelPaciente: async () => ({ id: "V1", organizationId: "O1", pacienteId: "P1", consentimientoEn: new Date() }) }));
vi.mock("@/lib/imagenes", () => ({ EXTENSION: { "image/jpeg": "jpg" }, tipoDeImagenEstudio: () => "image/jpeg" }));
vi.mock("@/lib/valoraciones", () => ({
  ANGULOS: ["FRENTE"], MAX_SUBIDAS_VENTANA: 10, VIDEO_MAX_BYTES: 1000, pacienteEdita: () => true,
  validarCupo: () => null, validarFotoValoracion: () => null, claveValida: () => true,
  claveMedia: () => "nueva.jpg", claveCopia: (k: string, c: string) => `${k}.${c}`,
}));

const { POST } = await import("./route");
const pedir = () => {
  const f = new FormData();
  f.set("angulo", "FRENTE");
  f.set("archivo", new File(["x"], "a.jpg"));
  const req = new Request("http://x", { method: "POST" });
  req.formData = async () => f;
  return POST(req, { params: Promise.resolve({ token: "t" }) });
};

beforeEach(() => { vi.clearAllMocks(); });

describe("POST archivos de valoración: evento en la misma transacción", () => {
  it("si falla el evento no se borran las claves previas, solo las nuevas", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    evento.mockRejectedValueOnce(new Error("sin evento"));
    expect((await pedir()).status).toBe(500);
    expect(borrarS3.mock.calls.flat()).toEqual(["nueva.jpg", "nueva.jpg.web", "nueva.jpg.thumb"]);
  });
  it("con éxito el evento recibe tx y las previas se borran", async () => {
    expect((await pedir()).status).toBe(200);
    expect(evento).toHaveBeenCalledWith(expect.objectContaining({ tipo: "valoracion.archivo_subido" }), tx);
    expect(borrarS3.mock.calls.flat()).toEqual(["previa.jpg", "previa.jpg.web", "previa.jpg.thumb"]);
  });
});

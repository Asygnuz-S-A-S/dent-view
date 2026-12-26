import { beforeEach, describe, expect, it, vi } from "vitest";

const enBd = vi.fn();
const crear = vi.fn();
const actualizar = vi.fn();
const transaccion = vi.fn();
const moverId = vi.fn();
const encolar = vi.fn();
const tx = { estudio: { findUnique: (a: unknown) => enBd(a), create: (a: unknown) => crear(a), update: (a: unknown) => actualizar(a) }, orden: { updateMany: vi.fn() } };
vi.mock("@dent-view/db", () => ({
  prisma: {
    pacienteTenant: { findFirst: async () => ({ id: "P1", persona: { tipoDocumento: "CC", numeroDocumento: "123" } }) },
    orden: { findFirst: async () => null },
    estudio: { findUnique: (a: unknown) => enBd(a), updateMany: (a: unknown) => moverId(a) },
    $transaction: (f: (t: unknown) => unknown) => transaccion(f),
  },
}));
vi.mock("@/lib/sesion", () => ({ contextoActivo: async () => ({ usuario: { id: "U1" }, organizationId: "O1", rol: "admin" }) }));
vi.mock("@/lib/roles", () => ({ CLINICOS: ["admin"] }));
vi.mock("@/lib/imagenes-servidor", () => ({ mismoOrigen: () => true }));
vi.mock("@/lib/entrega", () => ({ limitarIp: () => true }));
vi.mock("@/lib/eventos", () => ({ registrarEvento: vi.fn() }));
vi.mock("@/lib/planes-servidor", () => ({ sincronizarPlanConOrden: vi.fn() }));
vi.mock("@/lib/webhooks", () => ({ encolarWebhooks: (...a: unknown[]) => encolar(...a) }));
// El ZIP se simula con dos instancias, una por estudio.
vi.mock("@/lib/estudios-zip", () => ({
  ZipInvalido: class extends Error {},
  extraerDicomDeZip: async (_f: unknown, subir: (n: string, d: string) => Promise<void>) => { await subir("a", "1"); await subir("b", "2"); },
}));

const { POST } = await import("./route");

let llamadas: string[] = [];
let fallaEtiquetaNuevo = false;
let fallaSegundoModify = false;
let fallaSegundaInstancia = false;
let otroConMismoUid: string | null = null; // etiqueta de otro estudio de Orthanc con el UID de s1
const json = (d: unknown) => Response.json(d);
const fetchSimulado = vi.fn(async (url: string, init?: RequestInit) => {
  const ruta = url.replace("http://orthanc", "");
  const metodo = init?.method ?? "GET";
  llamadas.push(`${metodo} ${ruta}`);
  if (ruta === "/instances" && fallaSegundaInstancia && init!.body === "2") return new Response(null, { status: 500 });
  if (ruta === "/instances") return json({ ID: `i${init!.body}`, ParentStudy: `s${init!.body}`, Status: "Success" });
  if (ruta === "/tools/lookup") return json([{ ID: `s${String(init!.body).slice(-1)}`, Type: "Study" }, ...(otroConMismoUid && init!.body === "uid1" ? [{ ID: "gemelo", Type: "Study" }] : [])]);
  if (ruta === "/studies/gemelo") return json({ Labels: [otroConMismoUid] });
  if (metodo === "DELETE") return json({});
  if (ruta.includes("/labels/")) return new Response(null, { status: fallaEtiquetaNuevo && ruta.includes("/n") ? 500 : 200 });
  const [, , id, sub] = ruta.split("/");
  if (sub === "instances") return json([{ ID: `i${id!.slice(-1)}` }]);
  if (sub === "series") return json([{ MainDicomTags: { Modality: "CT" } }]);
  if (sub === "modify" && fallaSegundoModify && id === "s2") return new Response(null, { status: 500 });
  if (sub === "modify") return json({ ID: `n${id!.slice(-1)}` });
  return json({ Labels: [], MainDicomTags: { StudyInstanceUID: `uid${id!.slice(-1)}` }, PatientMainDicomTags: { PatientID: "otro" } });
});
vi.stubGlobal("fetch", fetchSimulado);

const pedir = () => {
  const cuerpo = new Uint8Array(200);
  cuerpo.set([0x50, 0x4b, 0x03, 0x04]);
  return POST(new Request("http://x/api/estudios/cargar?pacienteId=P1", { method: "POST", headers: { "content-type": "application/zip" }, body: cuerpo }));
};
const borrados = () => llamadas.filter((l) => l.startsWith("DELETE /studies/"));

beforeEach(() => {
  vi.clearAllMocks();
  process.env.ORTHANC_URL = "http://orthanc";
  llamadas = [];
  fallaEtiquetaNuevo = false;
  fallaSegundoModify = false;
  fallaSegundaInstancia = false;
  otroConMismoUid = null;
  enBd.mockResolvedValue(null);
  crear.mockResolvedValue({ id: "E1" });
  actualizar.mockResolvedValue({ id: "E1" });
  encolar.mockResolvedValue(0);
  transaccion.mockImplementation((f: (t: unknown) => unknown) => f(tx));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("POST /api/estudios/cargar: todo o nada", () => {
  it("registra los dos estudios y encola los webhooks", async () => {
    expect((await pedir()).status).toBe(200);
    expect(transaccion).toHaveBeenCalledTimes(1);
    expect(crear.mock.calls.map((c) => c[0].data.orthancId)).toEqual(["n1", "n2"]);
    expect(encolar).toHaveBeenCalledTimes(2);
  });
  it("si el segundo estudio choca no se modifica ni se crea nada", async () => {
    enBd.mockImplementation(async ({ where }) => (where.studyInstanceUid === "uid2" ? { id: "E2", organizationId: "O2", pacienteId: "P9" } : null));
    expect((await pedir()).status).toBe(409);
    expect(llamadas.filter((l) => l.includes("/modify"))).toEqual([]);
    expect(crear).not.toHaveBeenCalled();
    expect(llamadas).toContain("DELETE /instances/i1");
  });
  it("si falla la etiqueta tras /modify se borra el id nuevo", async () => {
    fallaEtiquetaNuevo = true;
    expect((await pedir()).status).toBe(502);
    expect(borrados()).toEqual(["DELETE /studies/n1"]);
    expect(transaccion).not.toHaveBeenCalled();
  });
  it("si falla la transacción se limpia Orthanc y no se encolan webhooks", async () => {
    transaccion.mockRejectedValue(new Error("BD caída"));
    expect((await pedir()).status).toBe(502);
    expect(borrados()).toEqual(["DELETE /studies/n1", "DELETE /studies/n2"]);
    expect(llamadas).toContain("DELETE /instances/i2");
    expect(encolar).not.toHaveBeenCalled();
  });
  it("un estudio que ya estaba en la BD nunca se borra", async () => {
    enBd.mockResolvedValue({ id: "E0", organizationId: "O1", pacienteId: "P1", ordenId: null });
    actualizar.mockRejectedValue(new Error("BD caída"));
    expect((await pedir()).status).toBe(502);
    expect(actualizar).toHaveBeenCalled();
    expect(borrados()).toEqual([]);
  });
  it("si alguien lo registra entre la fase 1 y la limpieza, no se borra", async () => {
    let registrado = false;
    enBd.mockImplementation(async () => (registrado ? { id: "E9", organizationId: "O1", pacienteId: "P1" } : null));
    fallaSegundoModify = true;
    moverId.mockImplementation(async () => { registrado = true; });
    expect((await pedir()).status).toBe(502);
    expect(borrados()).toEqual([]);
    expect(llamadas.filter((l) => l.startsWith("DELETE /instances/"))).toEqual([]);
  });
  it("si no se puede consultar la BD al limpiar, no se borra", async () => {
    transaccion.mockImplementation(() => { enBd.mockRejectedValue(new Error("BD caída")); throw new Error("BD caída"); });
    expect((await pedir()).status).toBe(502);
    expect(borrados()).toEqual([]);
  });
  it("una fila de otro centro da 409 sin etiquetar ni modificar", async () => {
    enBd.mockResolvedValue({ id: "E0", organizationId: "O2", pacienteId: null });
    expect((await pedir()).status).toBe(409);
    expect(llamadas.filter((l) => l.includes("/labels/") || l.includes("/modify"))).toEqual([]);
  });
  it("un estudio existente conserva etiquetas y su fila apunta al id nuevo aunque falle la etiqueta", async () => {
    enBd.mockResolvedValue({ id: "E0", organizationId: "O1", pacienteId: "P1", ordenId: null });
    fallaEtiquetaNuevo = true;
    expect((await pedir()).status).toBe(502);
    expect(moverId).toHaveBeenCalledWith({ where: { studyInstanceUid: "uid1", organizationId: "O1" }, data: { orthancId: "n1" } });
    const modify = fetchSimulado.mock.calls.find((c) => c[0].endsWith("/modify"))!;
    expect(JSON.parse(String(modify[1]!.body))).toMatchObject({ KeepLabels: true });
    expect(borrados()).toEqual([]);
  });
  // La fila de uid1 no existe al subir su primera instancia y sí después (la crea el worker).
  const filaDeUid1Aparece = (filaUid2: object | null = null, organizationId = "O1") => {
    let consultas = 0;
    enBd.mockImplementation(async ({ where }) => (where.studyInstanceUid === "uid2" ? filaUid2 : consultas++ ? { id: "E9", organizationId, pacienteId: "P1" } : null));
  };
  const instanciasBorradas = () => llamadas.filter((l) => l.startsWith("DELETE /instances/"));
  it("si el worker registra s1 durante la subida y falla la segunda instancia, no se borra s1", async () => {
    filaDeUid1Aparece();
    fallaSegundaInstancia = true;
    expect((await pedir()).status).toBe(502);
    expect(instanciasBorradas()).toEqual([]);
  });
  it("si el worker registra s1 antes de la fase 1 y choca uid2, no se borra s1", async () => {
    filaDeUid1Aparece({ id: "E2", organizationId: "O1", pacienteId: "P9" });
    expect((await pedir()).status).toBe(409);
    expect(instanciasBorradas()).toEqual(["DELETE /instances/i2"]);
  });
  it("si la fila que aparece es de otro centro, lo subido aquí se retira", async () => {
    filaDeUid1Aparece(null, "O2");
    expect((await pedir()).status).toBe(409);
    expect(instanciasBorradas()).toContain("DELETE /instances/i1");
  });
  it("de un estudio que ya tenía fila solo se retiran las instancias nuevas", async () => {
    enBd.mockResolvedValue({ id: "E0", organizationId: "O1", pacienteId: "P1", ordenId: null });
    fallaSegundaInstancia = true;
    expect((await pedir()).status).toBe(502);
    expect(instanciasBorradas()).toEqual(["DELETE /instances/i1"]);
  });
  it("otro estudio con el mismo UID etiquetado de otro centro y sin fila da 409 sin modificar ni crear", async () => {
    otroConMismoUid = "tenant-O2";
    expect((await pedir()).status).toBe(409);
    expect(llamadas.filter((l) => l.includes("/modify"))).toEqual([]);
    expect(crear).not.toHaveBeenCalled();
  });
  it("otro estudio con el mismo UID del mismo centro no da 409, pero ese estudio ya no es propio", async () => {
    otroConMismoUid = "tenant-O1";
    expect((await pedir()).status).toBe(200);
    transaccion.mockRejectedValue(new Error("BD caída"));
    llamadas = [];
    expect((await pedir()).status).toBe(502);
    expect(borrados()).toEqual(["DELETE /studies/n2"]);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sharp", () => {
  const paso = { flatten: () => paso, resize: () => paso, jpeg: () => paso, toBuffer: async () => Buffer.from("jpg") };
  return { default: () => paso };
});

const { capturaDeSerie } = await import("./captura-dicom");
let pedidos = 0;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("ORTHANC_URL", "http://orthanc");
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    pedidos++;
    if (url.endsWith("/series")) return Response.json([{ ID: "s", MainDicomTags: { SeriesInstanceUID: "1" }, Instances: ["i"] }]);
    if (url.endsWith("/instances")) return Response.json([{ ID: "i" }]);
    return new Response("png");
  }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const pide = async (id: string) => { const antes = pedidos; expect(await capturaDeSerie(id)).not.toBeNull(); return pedidos > antes; };

describe("caché de capturas", () => {
  it("reutiliza durante 10 minutos y luego vuelve a Orthanc", async () => {
    expect(await pide("a")).toBe(true);
    vi.advanceTimersByTime(9 * 60_000);
    expect(await pide("a")).toBe(false);
    vi.advanceTimersByTime(2 * 60_000);
    expect(await pide("a")).toBe(true);
  });

  it("guarda como máximo 50: descarta la más antigua", async () => {
    for (let i = 0; i <= 50; i++) await pide(`n${i}`);
    expect(await pide("n50")).toBe(false);
    expect(await pide("n0")).toBe(true);
  });
});

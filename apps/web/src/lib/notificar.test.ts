import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ MAX: Symbol("maxIntentos"), filas: [] as { id: string; intentos: number; maxIntentos: number; organizationId: string; estado: string; canal?: string; tipo?: string }[], enviadas: [] as string[] }));

vi.mock("@dent-view/db", () => ({
  prisma: {
    mensaje: {
      fields: { maxIntentos: m.MAX },
      // Simula el filtro `intentos < maxIntentos` de la consulta real y el `take`.
      findMany: async ({ where, take }: { where: { intentos?: { lt: unknown } }; take: number }) =>
        m.filas.filter((f) => where.intentos?.lt !== m.MAX || f.intentos < f.maxIntentos).slice(0, take),
      updateMany: async () => ({ count: 1 }),
      update: async ({ where }: { where: { id: string } }) => { m.enviadas.push(where.id); return {}; },
    },
    preferenciaContacto: { findUnique: async () => null },
    plantillaMensaje: { findFirst: async () => null },
  },
}));
vi.mock("./conectores", () => ({ conectores: { CORREO: { enviar: async () => ({ proveedor: "t", simulado: true }) } } }));
vi.mock("./correo/marca", () => ({ marcaDeCentro: async () => ({}) }));
vi.mock("./correo/vistas", () => ({ vistaMensaje: () => ({}) }));

import { despachar } from "./notificar";

describe("despachar", () => {
  beforeEach(() => { m.enviadas = []; });
  it("envía el nuevo aunque haya 10+ mensajes agotados más antiguos en el centro", async () => {
    const agotados = Array.from({ length: 12 }, (_, i) => ({ id: `a${i}`, intentos: 5, maxIntentos: 5, organizationId: "o", estado: "FALLIDO", canal: "CORREO", tipo: "CITA_CREADA" }));
    m.filas = [...agotados, { id: "nuevo", intentos: 0, maxIntentos: 5, organizationId: "o", estado: "EN_COLA", canal: "CORREO", tipo: "CITA_CREADA" }];
    const r = await despachar({ organizationId: "o", limite: 10 });
    expect(r.enviados).toBe(1);
    expect(m.enviadas).toContain("nuevo");
  });
});

// Rechazos de las acciones del CRM que no necesitan BD: prisma simulado.
import { beforeEach, describe, expect, it, vi } from "vitest";

const lead = vi.fn();
const creado = vi.fn();
vi.mock("@dent-view/db", () => ({ Prisma: {}, prisma: { lead: { findFirst: (...a: unknown[]) => lead(...a) }, pacienteTenant: { findFirst: async () => ({ id: "p1" }) }, persona: { create: creado } } }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const ctx = { organizationId: "O1", rol: "admin_tenant", usuario: { id: "u1" }, esAdmin: true };
vi.mock("@/lib/sesion", () => ({ exigirContexto: async () => ctx, exigirModulo: async () => {} }));
vi.mock("@/lib/presupuestos-servidor", async (orig) => ({ ...(await orig<object>()), contextoPresupuestos: async () => ctx }));

const { convertirEnPaciente } = await import("@/app/(app)/crm/actions");
const { guardarPresupuesto } = await import("@/app/(app)/presupuestos/actions");
const cotizar = (extra: object) => guardarPresupuesto(null, { titulo: "QA", validoHasta: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10), items: [{ descripcion: "Consulta QA", cantidad: 1, valorUnitario: 1000 }], ...extra } as never);

describe("leads doctor y lead ajeno", () => {
  beforeEach(() => { lead.mockReset(); creado.mockReset(); });
  it("un doctor no se convierte en paciente, tampoco para agendar", async () => {
    lead.mockResolvedValue({ id: "l1", tipo: "DOCTOR", pacienteId: null });
    for (const paraAgendar of [false, true]) expect(await convertirEnPaciente("l1", { tipoDocumento: "CC", numeroDocumento: "123456", paraAgendar })).toEqual({ error: "Un doctor no se registra como paciente" });
    expect(creado).not.toHaveBeenCalled();
  });
  it("no se cotiza a un lead doctor", async () => {
    lead.mockResolvedValue({ id: "l1", tipo: "DOCTOR", pacienteId: null });
    expect(await cotizar({ leadId: "l1" })).toEqual({ error: "No se cotiza a un lead de doctor" });
  });
  it("con paciente y lead: el lead debe ser del centro y de ese paciente", async () => {
    for (const encontrado of [null, { pacienteId: null }, { pacienteId: "otro" }]) {
      lead.mockResolvedValue(encontrado);
      expect(await cotizar({ pacienteId: "p1", leadId: "l1" })).toEqual({ error: "El lead no corresponde a ese paciente" });
    }
    expect(lead.mock.calls[0]![0]).toMatchObject({ where: { id: "l1", organizationId: "O1" } });
  });
});

// Integración con Postgres real: corre solo con TEST_DATABASE_URL (base con las migraciones aplicadas); sin ella se omite.
// Ejemplo: TEST_DATABASE_URL=postgresql://postgres:x@localhost:55432/postgres npx vitest run src/lib/convenio-beneficio-servidor.test.ts
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/eventos", () => ({ registrarEvento: async () => undefined }));
const URL_BD = process.env.TEST_DATABASE_URL;

describe.skipIf(!URL_BD)("libro de beneficios (BD real)", () => {
  type Servidor = typeof import("./convenio-beneficio-servidor");
  let prisma: typeof import("@dent-view/db").prisma;
  let s: Servidor;
  const sufijo = String(Date.now()).slice(-8);
  const org = `bt-org-${sufijo}`;
  const ids = { convenio: `bt-conv-${sufijo}`, servicio: `bt-serv-${sufijo}`, paciente: `bt-pac-${sufijo}` };
  const tx = <T>(f: (t: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<T>) => prisma.$transaction(f);

  async function factura(n: number, items: number[], estado: "ABIERTA" | "PAGADA" = "ABIERTA") {
    const total = items.reduce((t, v) => t + v, 0);
    return prisma.factura.create({
      data: {
        id: `bt-fac-${sufijo}-${n}`, organizationId: org, numero: n, pacienteId: ids.paciente, responsable: "CONVENIO", convenioId: ids.convenio, total, estado,
        items: { create: items.map((v, i) => ({ id: `bt-it-${sufijo}-${n}-${i}`, descripcion: `Estudio ${i}`, valorUnitario: v, servicioId: ids.servicio })) },
      },
    });
  }
  const pagar = async (facturaId: string, valor: number, medio: "EFECTIVO" | "SALDO_CONVENIO" = "EFECTIVO") => {
    await prisma.pago.create({ data: { facturaId, valor, medio } });
    await prisma.factura.update({ where: { id: facturaId }, data: { estado: "PAGADA" } });
  };
  const sync = (facturaId: string, ahora?: Date) => tx((t) => s.sincronizarBeneficiosFactura(t, { organizationId: org, facturaId, actorId: null, ahora }));
  const vigentes = (facturaId: string) => prisma.movimientoBeneficio.findMany({ where: { facturaId, tipo: "BENEFICIO", estado: { not: "REVERSADO" } } });

  beforeAll(async () => {
    process.env.DATABASE_URL = URL_BD;
    prisma = (await import("@dent-view/db")).prisma;
    s = await import("./convenio-beneficio-servidor");
    await prisma.organization.create({ data: { id: org, name: "BT", slug: org } });
    await prisma.persona.create({ data: { id: `bt-per-${sufijo}`, numeroDocumento: sufijo, nombre: "Paciente BT" } });
    await prisma.pacienteTenant.create({ data: { id: ids.paciente, organizationId: org, personaId: `bt-per-${sufijo}`, nombre: "Paciente BT" } });
    await prisma.servicio.create({ data: { id: ids.servicio, organizationId: org, categoria: "OTRO", nombre: "Estudio BT", precioDigital: 100_000 } });
    await prisma.convenio.create({ data: { id: ids.convenio, organizationId: org, nombre: "Consultorio BT", tipoPagador: "EMPRESA" } });
    await prisma.convenioBeneficio.create({ data: { organizationId: org, convenioId: ids.convenio, tipo: "PORCENTAJE", valor: 10, entrega: "SALDO_A_FAVOR" } });
  });
  afterAll(async () => {
    if (URL_BD) await prisma.organization.delete({ where: { id: org } }); // cascada: libro, liquidaciones, aplicaciones
    await prisma?.$disconnect();
  });

  it("genera un movimiento por servicio pagado y reprocesar no duplica", async () => {
    const f = await factura(1, [100_000, 100_000]);
    await sync(f.id);
    expect(await vigentes(f.id)).toHaveLength(0); // abierta: nada
    await pagar(f.id, 200_000);
    await sync(f.id);
    await sync(f.id);
    const m = await vigentes(f.id);
    expect(m.map((x) => x.beneficio)).toEqual([10_000, 10_000]);
    expect(m[0]!.regla).toMatchObject({ version: 1, tipo: "PORCENTAJE", valor: 10 });
  });

  it("al anular el pago reversa con asiento contrario (sin borrar) y es idempotente; al volver a pagar genera de nuevo", async () => {
    const f = `bt-fac-${sufijo}-1`;
    await prisma.pago.updateMany({ where: { facturaId: f }, data: { anuladoEn: new Date() } });
    await prisma.factura.update({ where: { id: f }, data: { estado: "ABIERTA" } });
    await sync(f);
    await sync(f);
    const todos = await prisma.movimientoBeneficio.findMany({ where: { facturaId: f }, orderBy: { creadoEn: "asc" } });
    expect(todos.filter((x) => x.tipo === "BENEFICIO").every((x) => x.estado === "REVERSADO")).toBe(true);
    expect(todos.filter((x) => x.tipo === "REVERSA").map((x) => x.beneficio)).toEqual([-10_000, -10_000]);
    expect(todos.reduce((t, x) => t + x.beneficio, 0)).toBe(0);
    await pagar(f, 200_000);
    await sync(f);
    expect(await vigentes(f)).toHaveLength(2);
  });

  it("cerrar la liquidación deja el saldo disponible; aplicarlo no se pasa y se revierte sin borrar", async () => {
    const liq = await prisma.liquidacionBeneficio.findFirstOrThrow({ where: { organizationId: org, convenioId: ids.convenio, estado: "ABIERTA" } });
    expect(await tx((t) => s.cerrarLiquidacionBeneficio(t, { organizationId: org, liquidacionId: liq.id, actorId: "u" }))).toBeNull();
    expect(await tx((t) => s.cerrarLiquidacionBeneficio(t, { organizationId: org, liquidacionId: liq.id, actorId: "u" }))).toBe("La liquidación ya está cerrada");
    expect((await s.totalesConvenio(prisma, org, ids.convenio)).disponible).toBe(20_000);

    const f2 = await factura(2, [150_000]);
    expect(await tx((t) => s.aplicarSaldoComoPago(t, { organizationId: org, facturaId: f2.id, actorId: "u" }))).toBeNull();
    const pago = await prisma.pago.findFirstOrThrow({ where: { facturaId: f2.id } });
    expect(pago).toMatchObject({ valor: 20_000, medio: "SALDO_CONVENIO" });
    expect((await s.totalesConvenio(prisma, org, ids.convenio)).disponible).toBe(0);
    expect(await tx((t) => s.aplicarSaldoComoPago(t, { organizationId: org, facturaId: f2.id, actorId: "u" }))).toBe("El convenio no tiene saldo disponible");
    expect((await prisma.movimientoBeneficio.findMany({ where: { facturaId: `bt-fac-${sufijo}-1`, estado: "APLICADO" } })).length).toBe(2);

    await prisma.pago.update({ where: { id: pago.id }, data: { anuladoEn: new Date() } });
    await tx((t) => s.revertirAplicaciones(t, { organizationId: org, pagoId: pago.id }));
    expect((await s.totalesConvenio(prisma, org, ids.convenio)).disponible).toBe(20_000);
    expect(await prisma.aplicacionBeneficio.count({ where: { organizationId: org, pagoId: pago.id, revertidaEn: { not: null } } })).toBe(1);
  });

  it("cambiar la regla no altera lo ya generado: el movimiento nuevo usa la versión nueva", async () => {
    await prisma.convenioBeneficio.update({ where: { convenioId: ids.convenio }, data: { valor: 20, version: 2 } });
    const f3 = await factura(3, [100_000]);
    await pagar(f3.id, 100_000);
    await sync(f3.id);
    expect((await vigentes(f3.id))[0]).toMatchObject({ beneficio: 20_000, regla: expect.objectContaining({ version: 2, valor: 20 }) });
    expect((await vigentes(`bt-fac-${sufijo}-1`))[0]).toMatchObject({ beneficio: 10_000, regla: expect.objectContaining({ version: 1, valor: 10 }) });
  });

  it("el descuento en factura usa el saldo hasta la mitad de la cuenta", async () => {
    // Saldo disponible del convenio: lo liquidado menos lo aplicado (20.000 por el primer cierre; el movimiento nuevo sigue abierto).
    const d = await tx((t) => s.descuentoParaFactura(t, { organizationId: org, convenioId: null, doctorId: null, subtotales: [30_000] }));
    expect(d).toBeNull(); // sin convenio no hay descuento
    await prisma.convenioBeneficio.update({ where: { convenioId: ids.convenio }, data: { entrega: "DESCUENTO_EN_FACTURA" } });
    const r = await tx((t) => s.descuentoParaFactura(t, { organizationId: org, convenioId: ids.convenio, subtotales: [30_000, 10_000] }));
    expect(r?.descuentos.reduce((a, b) => a + b, 0)).toBe(20_000); // min(saldo 20.000, mitad 20.000)
    const r2 = await tx((t) => s.descuentoParaFactura(t, { organizationId: org, convenioId: ids.convenio, subtotales: [10_000] }));
    expect(r2?.descuentos).toEqual([5_000]); // mitad de la cuenta
  });

  it("pagar con saldo de convenio no genera beneficio sobre lo pagado con saldo", async () => {
    const f4 = await factura(4, [50_000]);
    await pagar(f4.id, 50_000, "SALDO_CONVENIO");
    await sync(f4.id);
    expect(await vigentes(f4.id)).toHaveLength(0);
  });
});

// Convenios por volumen de Lumia: 3 consultorios clientes (porcentaje con tramos, valor fijo y saldo a favor) con cuentas pagadas en los últimos 4 meses,
// liquidaciones cerradas y saldo aplicado en parte. Usa la misma lógica de la app (sincronizarBeneficiosFactura, cerrarLiquidacion, aplicarSaldoComoPago),
// así que los números son los que produciría la operación real. Es un beneficio comercial al cliente que compra; no es comisión por remitir pacientes.
import { prisma } from "@dent-view/db";
import { cerrarLiquidacionBeneficio, aplicarSaldoComoPago, descuentoParaFactura, registrarDescuentoAplicado, sincronizarBeneficiosFactura } from "../../src/lib/convenio-beneficio-servidor";
import { mesBogota } from "../../src/lib/convenio-beneficio";
import { FECHA_BASE, log } from "./util";

const [BY, BM, BD] = FECHA_BASE.split("-").map(Number) as [number, number, number];
/** 10:00 (Bogotá) del día `dia` del mes que está `atras` meses antes de FECHA_BASE. */
const enMes = (atras: number, dia: number) => new Date(Date.UTC(BY, BM - 1 - atras, dia, 15));
const masDias = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

type Def = {
  nombre: string; nit: string; correoDoctor: string; entrega: "DESCUENTO_EN_FACTURA" | "SALDO_A_FAVOR"; tipo: "PORCENTAJE" | "VALOR_FIJO"; valor: number;
  tramos?: { desde: number; valor: number }[]; topeMensual?: number; excepcion?: { tipo: "PORCENTAJE" | "VALOR_FIJO"; valor: number }; facturasPorMes: number; itemsPorFactura: number; mitadAcargoDoctor?: boolean;
};
const DEFS: Def[] = [
  { nombre: "Consultorio Ortodoncia Ríos", nit: "901.455.120-3", correoDoctor: "marcela.rios", entrega: "DESCUENTO_EN_FACTURA", tipo: "PORCENTAJE", valor: 5, tramos: [{ desde: 11, valor: 8 }], topeMensual: 600_000, facturasPorMes: 4, itemsPorFactura: 3, mitadAcargoDoctor: true },
  { nombre: "Consultorio Implantología Salazar", nit: "901.233.874-9", correoDoctor: "ricardo.salazar", entrega: "DESCUENTO_EN_FACTURA", tipo: "VALOR_FIJO", valor: 15_000, facturasPorMes: 2, itemsPorFactura: 3 },
  { nombre: "Consultorio Endodoncia Pineda", nit: "901.610.552-6", correoDoctor: "juliana.pineda", entrega: "SALDO_A_FAVOR", tipo: "PORCENTAJE", valor: 6, excepcion: { tipo: "VALOR_FIJO", valor: 20_000 }, facturasPorMes: 3, itemsPorFactura: 2 },
];

export async function construirConveniosBeneficio(o: { orgId: string; slug: string; adminId: string }) {
  const { orgId: org, slug, adminId } = o;
  if (await prisma.convenio.findFirst({ where: { organizationId: org, nombre: DEFS[0]!.nombre }, select: { id: true } })) return log("  convenios por volumen: ya existen, no se repiten.");
  const [servicios, pacientes, miembros] = await Promise.all([
    prisma.servicio.findMany({ where: { organizationId: org, activo: true, precioDigital: { gt: 0 } }, orderBy: { nombre: "asc" }, take: 8 }),
    prisma.pacienteTenant.findMany({ where: { organizationId: org }, orderBy: { id: "asc" }, take: 40, select: { id: true } }),
    prisma.member.findMany({ where: { organizationId: org, role: "doctor_remitente" }, include: { user: { select: { email: true } } } }),
  ]);
  if (servicios.length < 3 || pacientes.length < 5) return log("  convenios por volumen: faltan servicios o pacientes, se omite.");
  const doctorDe = (c: string) => miembros.find((m) => m.user.email === `${c}@${slug}.ejemplo.invalid`)?.userId ?? null;
  let numero = (await prisma.factura.aggregate({ where: { organizationId: org }, _max: { numero: true } }))._max.numero ?? 0;
  let uid = 0;
  const pagar = async (facturaId: string, valor: number, fecha: Date) => {
    await prisma.$transaction(async (tx) => {
      await tx.pago.create({ data: { facturaId, valor, medio: "TRANSFERENCIA", fecha, registradoPorId: adminId } });
      await tx.factura.update({ where: { id: facturaId }, data: { estado: "PAGADA" } });
      await sincronizarBeneficiosFactura(tx, { organizationId: org, facturaId, actorId: adminId, ahora: fecha });
    });
  };

  for (const [c, d] of DEFS.entries()) {
    const doctorId = doctorDe(d.correoDoctor);
    const convenio = await prisma.convenio.create({ data: { organizationId: org, nombre: d.nombre, nit: d.nit, tipoPagador: "EMPRESA", nitPagador: d.nit, contacto: "Administración del consultorio" } });
    await prisma.convenioBeneficio.create({
      data: {
        organizationId: org, convenioId: convenio.id, doctorId, tipo: d.tipo, valor: d.valor, entrega: d.entrega, topeMensual: d.topeMensual ?? null, tramos: d.tramos ?? undefined, vigenteDesde: enMes(5, 1),
        reglasServicio: d.excepcion ? { create: [{ servicioId: servicios[0]!.id, ...d.excepcion }] } : undefined,
      },
    });
    const crear = async (fecha: Date, nItems: number, aCargoDoctor: boolean, extra?: { descripcion: string; valor: number }) => {
      const items = extra
        ? [{ descripcion: extra.descripcion, valorUnitario: extra.valor, servicioId: null }]
        : Array.from({ length: nItems }, (_, i) => { const s = servicios[(uid + i) % servicios.length]!; return { descripcion: s.nombre, valorUnitario: s.precioDigital!, servicioId: s.id }; });
      const subtotal = items.reduce((t, i) => t + i.valorUnitario, 0);
      numero++;
      const id = `${slug}-cbv-${c}-${++uid}`;
      await prisma.factura.create({
        data: {
          id, organizationId: org, numero, pacienteId: pacientes[uid % pacientes.length]!.id, responsable: aCargoDoctor && doctorId ? "DOCTOR" : "CONVENIO", responsableId: aCargoDoctor && doctorId ? doctorId : null,
          convenio: aCargoDoctor && doctorId ? null : d.nombre, convenioId: aCargoDoctor && doctorId ? null : convenio.id, total: subtotal, estado: "ABIERTA", fecha, vence: masDias(fecha, 30),
          items: { create: items.map((i, k) => ({ id: `${id}-i${k}`, ...i })) },
        },
      });
      return { id, subtotal };
    };

    for (let atras = 4; atras >= 1; atras--) {
      for (let j = 0; j < d.facturasPorMes; j++) {
        const fecha = enMes(atras, 3 + j * 6);
        const f = await crear(fecha, d.itemsPorFactura, !!d.mitadAcargoDoctor && j % 2 === 1);
        await pagar(f.id, f.subtotal, masDias(fecha, 2));
      }
      const liq = await prisma.liquidacionBeneficio.findFirst({ where: { organizationId: org, convenioId: convenio.id, mes: mesBogota(enMes(atras, 15)) } });
      if (liq) await prisma.$transaction((tx) => cerrarLiquidacionBeneficio(tx, { organizationId: org, liquidacionId: liq.id, actorId: adminId }));
    }

    // Mes en curso: una cuenta pagada (queda en la liquidación abierta) y una cuenta abierta que usa el saldo.
    if (BD >= 5) {
      const f = await crear(enMes(0, 1), d.itemsPorFactura, false);
      await pagar(f.id, f.subtotal, enMes(0, 3));
    }
    const hoy = enMes(0, Math.max(1, BD - 1));
    if (d.entrega === "SALDO_A_FAVOR") {
      const f = await crear(hoy, 1, false, { descripcion: "Tomografía CBCT adicional", valor: 80_000 });
      await prisma.$transaction((tx) => aplicarSaldoComoPago(tx, { organizationId: org, facturaId: f.id, actorId: adminId }));
    } else {
      // Descuento en la factura: el saldo liquidado baja el total de la cuenta nueva (descuento por ítem), igual que crearFactura.
      const items = Array.from({ length: 2 }, (_, i) => { const s = servicios[(uid + i) % servicios.length]!; return { descripcion: s.nombre, valorUnitario: s.precioDigital!, servicioId: s.id }; });
      const subtotales = items.map((i) => i.valorUnitario);
      await prisma.$transaction(async (tx) => {
        const dsc = await descuentoParaFactura(tx, { organizationId: org, convenioId: convenio.id, subtotales });
        const desc = dsc?.descuentos ?? subtotales.map(() => 0);
        const total = subtotales.reduce((t, v) => t + v, 0) - desc.reduce((t, v) => t + v, 0);
        numero++;
        const id = `${slug}-cbv-${c}-${++uid}`;
        await tx.factura.create({
          data: { id, organizationId: org, numero, pacienteId: pacientes[uid % pacientes.length]!.id, responsable: "CONVENIO", convenio: d.nombre, convenioId: convenio.id, total, estado: "ABIERTA", fecha: hoy, vence: masDias(hoy, 30), items: { create: items.map((i, k) => ({ id: `${id}-i${k}`, ...i, descuento: desc[k]! })) } },
        });
        if (dsc) await registrarDescuentoAplicado(tx, { organizationId: org, convenioId: dsc.convenioId, facturaId: id, valor: desc.reduce((t, v) => t + v, 0), actorId: adminId, pacienteId: null, numero });
      });
    }
  }
  log("  convenios por volumen: 3 consultorios con cuentas pagadas, liquidaciones cerradas y saldo aplicado en parte.");
}

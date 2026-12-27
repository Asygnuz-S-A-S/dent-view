// La etapa del lead sigue a sus citas: integración contra la BD de desarrollo (hace falta DATABASE_URL). Se omite si no hay BD.
import { prisma } from "@dent-view/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const hayBD = !!process.env.DATABASE_URL;
const SUF = Date.now().toString(36);
const ORG = `qa-citas-${SUF}`, OTRO = `qa-citas-otro-${SUF}`;

describe.skipIf(!hayBD)("lead y citas contra la BD", () => {
  let agenda: typeof import("./agenda-servicio");
  let motor: typeof import("./crm-motor-datos");
  let salaId = "";
  let n = 0;

  async function caso(org = ORG) {
    const persona = await prisma.persona.create({ data: { tipoDocumento: "CC", numeroDocumento: `QC${SUF}${++n}` } });
    const paciente = await prisma.pacienteTenant.create({ data: { organizationId: org, personaId: persona.id, nombre: `QA ${n}`, correo: `qa-${SUF}-${n}@example.test` } });
    const lead = await prisma.lead.create({ data: { organizationId: org, nombre: `QA ${n}`, origen: "OTRO", pacienteId: paciente.id } });
    return { paciente, lead };
  }
  // Cada cita va en un día futuro distinto: sin cruces y siempre posterior a la creación del lead.
  const fecha = () => new Date(Date.now() + (30 + ++n) * 86_400_000).toISOString().slice(0, 10);
  const agendar = async (pacienteId: string, extra: { id?: string; fecha?: string; inicioMin?: number; estado?: "PROGRAMADA" | "ATENDIDA" | "NO_ASISTIO" } = {}) => {
    const r = await agenda.guardarCitaEnCentro({ organizationId: ORG, actorId: null, datos: { salaId, pacienteId, fecha: fecha(), inicioMin: 540, duracion: 30, ...extra } });
    if ("error" in r) throw new Error(r.error);
    return r.id;
  };
  const cambiar = (citaId: string, estado: "ATENDIDA" | "NO_ASISTIO") =>
    agenda.cambiarEstadoCita({ organizationId: ORG, actorId: "qa", citaId, estado, desde: ["PROGRAMADA"], errorDesde: "cerrada" });
  const etapa = async (id: string) => (await prisma.lead.findUniqueOrThrow({ where: { id } })).etapa;
  const tareas = (leadId: string) => prisma.tareaCRM.findMany({ where: { leadId }, select: { estado: true } });
  const enlace = async (citaId: string) => (await prisma.cita.findUniqueOrThrow({ where: { id: citaId } })).leadId;

  beforeAll(async () => {
    agenda = await import("./agenda-servicio");
    motor = await import("./crm-motor-datos");
    for (const id of [ORG, OTRO]) {
      await prisma.organization.create({ data: { id, name: id, slug: id } });
      await prisma.configCentro.create({ data: { organizationId: id, tipoCentro: "CENTRO_RADIOLOGICO" } });
    }
    salaId = (await prisma.sala.create({ data: { organizationId: ORG, nombre: "Sala QA" } })).id;
  });
  afterAll(async () => {
    for (const id of [ORG, OTRO]) {
      await prisma.cita.deleteMany({ where: { organizationId: id } });
      await prisma.evento.deleteMany({ where: { organizationId: id } }).catch(() => {});
      await prisma.organization.delete({ where: { id } }).catch(() => {});
    }
    await prisma.persona.deleteMany({ where: { numeroDocumento: { startsWith: `QC${SUF}` } } }).catch(() => {});
  });

  it("enlaza, crea una sola tarea al faltar, la cierra al reagendar y gana al atender", async () => {
    const { paciente, lead } = await caso();
    const primera = await agendar(paciente.id);
    expect(await enlace(primera)).toBe(lead.id);
    expect(await etapa(lead.id)).toBe("VALORACION_AGENDADA");
    expect(await cambiar(primera, "NO_ASISTIO")).toEqual({});
    expect(await cambiar(primera, "NO_ASISTIO")).toEqual({ error: "cerrada" }); // doble clic
    expect(await etapa(lead.id)).toBe("CONTACTADO");
    expect(await tareas(lead.id)).toEqual([{ estado: "PENDIENTE" }]);
    const segunda = await agendar(paciente.id);
    expect(await tareas(lead.id)).toEqual([{ estado: "HECHA" }]);
    await cambiar(segunda, "ATENDIDA");
    expect(await etapa(lead.id)).toBe("GANADO");
    // Una cita posterior ya no se enlaza al lead cerrado.
    expect(await enlace(await agendar(paciente.id))).toBeNull();
  });

  it("corrige en los dos sentidos una etapa puesta por una cita", async () => {
    const { paciente, lead } = await caso();
    const dia = fecha();
    const id = await agendar(paciente.id, { fecha: dia });
    await agendar(paciente.id, { id, fecha: dia, estado: "ATENDIDA" });
    expect(await etapa(lead.id)).toBe("GANADO");
    await agendar(paciente.id, { id, fecha: dia, estado: "NO_ASISTIO" });
    expect(await etapa(lead.id)).toBe("CONTACTADO");
    await agendar(paciente.id, { id, fecha: dia, estado: "ATENDIDA" });
    expect(await etapa(lead.id)).toBe("GANADO");
  });

  it("al cambiar el paciente de la cita recalcula los dos leads", async () => {
    const a = await caso(), b = await caso();
    const dia = fecha();
    const id = await agendar(a.paciente.id, { fecha: dia });
    await agendar(b.paciente.id, { id, fecha: dia });
    expect(await enlace(id)).toBe(b.lead.id);
    expect(await etapa(a.lead.id)).toBe("CONTACTADO");
    expect(await etapa(b.lead.id)).toBe("VALORACION_AGENDADA");
  });

  it("un cruce rechazado no mueve el lead", async () => {
    const a = await caso(), b = await caso();
    const dia = fecha();
    await agendar(a.paciente.id, { fecha: dia });
    await expect(agendar(b.paciente.id, { fecha: dia })).rejects.toThrow("Ya hay una cita");
    expect(await etapa(b.lead.id)).toBe("NUEVO");
  });

  it("no toca leads ni citas de otro centro", async () => {
    const ajeno = await caso(OTRO);
    const { paciente, lead } = await caso();
    const id = await agendar(paciente.id);
    await prisma.$transaction((tx) => motor.sincronizarLeadConCita(tx, { organizationId: OTRO, citaId: id, actorId: null }));
    expect(await enlace(id)).toBe(lead.id);
    expect(await etapa(ajeno.lead.id)).toBe("NUEVO");
    expect(await agenda.cambiarEstadoCita({ organizationId: OTRO, actorId: "qa", citaId: id, estado: "ATENDIDA", desde: ["PROGRAMADA"], errorDesde: "cerrada" })).toEqual({ error: "Cita no encontrada" });
  });

  it("la conciliación enlaza una cita creada por fuera de la agenda", async () => {
    const { paciente, lead } = await caso();
    const inicio = new Date(Date.now() + 86_400_000);
    const cita = await prisma.cita.create({ data: { organizationId: ORG, salaId, pacienteId: paciente.id, inicio, fin: new Date(inicio.getTime() + 1_800_000) } });
    await motor.conciliarCitasDeLeads(new Date(), ORG);
    expect(await enlace(cita.id)).toBe(lead.id);
    expect(await etapa(lead.id)).toBe("VALORACION_AGENDADA");
  });

  it("dos clics a la vez: uno cambia la cita y el otro recibe el aviso", async () => {
    const { paciente, lead } = await caso();
    const id = await agendar(paciente.id);
    const r = await Promise.all([cambiar(id, "NO_ASISTIO"), cambiar(id, "NO_ASISTIO")]);
    expect(r.filter((x) => x.error)).toEqual([{ error: "cerrada" }]);
    expect(await tareas(lead.id)).toEqual([{ estado: "PENDIENTE" }]);
  });

  it("el cruce que solo ve la BD (EXCLUDE por profesional) revierte y no mueve el lead", async () => {
    const a = await caso(), b = await caso();
    const otraSala = (await prisma.sala.create({ data: { organizationId: ORG, nombre: `Sala QA ${++n}` } })).id;
    const dia = fecha();
    const ocupada = await agendar(a.paciente.id, { fecha: dia });
    const r = await agenda.guardarCitaEnCentro({ organizationId: ORG, actorId: null, datos: { salaId: otraSala, pacienteId: b.paciente.id, fecha: dia, inicioMin: 600, duracion: 30 } });
    if ("error" in r) throw new Error(r.error);
    await prisma.cita.updateMany({ where: { id: { in: [ocupada, r.id] } }, data: { profesionalId: `qa-prof-${SUF}` } });
    expect(await agenda.guardarCitaEnCentro({ organizationId: ORG, actorId: null, datos: { id: r.id, salaId: otraSala, pacienteId: b.paciente.id, fecha: dia, inicioMin: 540, duracion: 30, estado: "ATENDIDA" } })).toEqual({ error: "Ya hay una cita en esa sala a esa hora" });
    expect(await etapa(b.lead.id)).toBe("VALORACION_AGENDADA");
  });

  it("una cita que terminó antes de crearse el lead no se enlaza ni lo gana", async () => {
    const { paciente, lead } = await caso();
    const inicio = new Date(Date.now() - 4 * 3_600_000);
    const cita = await prisma.cita.create({ data: { organizationId: ORG, salaId, pacienteId: paciente.id, inicio, fin: new Date(inicio.getTime() + 1_800_000), estado: "ATENDIDA" } });
    expect((await motor.conciliarCitasDeLeads(new Date(), ORG)).errores).toBe(0);
    await prisma.$transaction((tx) => motor.sincronizarLeadConCita(tx, { organizationId: ORG, citaId: cita.id, actorId: null }));
    expect(await enlace(cita.id)).toBeNull();
    expect(await etapa(lead.id)).toBe("NUEVO");
  });

  it("mover la cita descarta el aviso pendiente y encola el de la hora nueva", async () => {
    const recordatorios = await import("./recordatorios");
    const { paciente } = await caso();
    const dia = fecha();
    const id = await agendar(paciente.id, { fecha: dia });
    const antes = () => new Date(Date.parse(`${dia}T12:00:00Z`)); // 07:00 en Bogotá
    const avisos = () => prisma.mensaje.findMany({ where: { organizationId: ORG, pacienteId: paciente.id, tipo: "CITA_RECORDATORIO" }, orderBy: { creadoEn: "asc" }, select: { estado: true, contexto: true } });
    await recordatorios.generarRecordatoriosCita(antes(), ORG);
    await agendar(paciente.id, { id, fecha: dia, inicioMin: 600 });
    await recordatorios.generarRecordatoriosCita(antes(), ORG);
    expect((await avisos()).map((m) => [m.estado, (m.contexto as { hora: string }).hora])).toEqual([["OMITIDO", "09:00"], ["EN_COLA", "10:00"]]);
  });

  it("mover a otro día una cita perdida la vuelve a programar y cierra la tarea", async () => {
    const { paciente, lead } = await caso();
    const id = await agendar(paciente.id);
    await cambiar(id, "NO_ASISTIO");
    await agendar(paciente.id, { id, estado: "NO_ASISTIO" }); // el diálogo reenvía el estado que tenía
    expect((await prisma.cita.findUniqueOrThrow({ where: { id } })).estado).toBe("PROGRAMADA");
    expect(await etapa(lead.id)).toBe("VALORACION_AGENDADA");
    expect(await tareas(lead.id)).toEqual([{ estado: "HECHA" }]);
  });

  it("la tarea se cierra al cerrar el lead y cuando la cita nueva va a otro lead del paciente", async () => {
    const a = await caso();
    await cambiar(await agendar(a.paciente.id), "NO_ASISTIO");
    await motor.cambiarEtapaLead(prisma, { organizationId: ORG, leadId: a.lead.id, etapa: "PERDIDO", motivoPerdida: "QA" });
    expect(await tareas(a.lead.id)).toEqual([{ estado: "HECHA" }]);
    const b = await caso();
    await cambiar(await agendar(b.paciente.id), "NO_ASISTIO");
    const nuevo = await prisma.lead.create({ data: { organizationId: ORG, nombre: "QA nuevo", origen: "OTRO", pacienteId: b.paciente.id } });
    expect(await enlace(await agendar(b.paciente.id))).toBe(nuevo.id);
    expect(await tareas(b.lead.id)).toEqual([{ estado: "HECHA" }]);
  });

  it("odontología: una atendida anterior no impide la tarea de la cita perdida", async () => {
    await prisma.configCentro.update({ where: { organizationId: ORG }, data: { tipoCentro: "CENTRO_ODONTOLOGICO" } });
    const { paciente, lead } = await caso();
    await cambiar(await agendar(paciente.id), "ATENDIDA");
    await cambiar(await agendar(paciente.id), "NO_ASISTIO");
    expect(await etapa(lead.id)).toBe("VALORACION_REALIZADA");
    expect(await tareas(lead.id)).toEqual([{ estado: "PENDIENTE" }]);
    await prisma.configCentro.update({ where: { organizationId: ORG }, data: { tipoCentro: "CENTRO_RADIOLOGICO" } });
  });

  it("los leads doctor no entran en las secuencias de lead", async () => {
    const s = await prisma.secuenciaCRM.create({ data: { organizationId: ORG, nombre: "QA", disparador: "LEAD_NUEVO", activa: true, pasos: { create: [{ organizationId: ORG, orden: 0, accion: "TAREA", tareaTitulo: "x" }] } } });
    const doctor = await prisma.lead.create({ data: { organizationId: ORG, nombre: "QA doctor", origen: "OTRO", tipo: "DOCTOR" } });
    await motor.detectarDisparos(ORG);
    expect(await prisma.inscripcionSecuencia.count({ where: { secuenciaId: s.id, leadId: doctor.id } })).toBe(0);
  });
});

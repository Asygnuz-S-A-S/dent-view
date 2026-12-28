// Pendientes del centro: contadores del menú y avisos de la campana. Solo nombres, horas y salas (M5: nada clínico).
import { prisma, type Prisma } from "@dent-view/db";
import { horaTexto, hoyBogota, utcABogota } from "./agenda";
import { alcanceLeads } from "./crm-datos";
import { diaBogota, inicioDiaBogota } from "./inicio";
import { puedeAbrir } from "./menu-perfil";
import { filtroPorAgendar } from "./ordenes";
import type { TipoCentro } from "./tipo-centro";

export type Aviso = { id: string; tipo: "llego" | "confirmar" | "lead"; titulo: string; detalle: string; href: string };
export type Avisos = { contadores: Record<string, number>; avisos: Aviso[] };

const DIA = 86_400_000;
const MAX = 5; // por tipo: la campana muestra lo próximo, el resto está en su pantalla

type Ctx = { organizationId: string; rol: string; usuario: { id: string } };

export async function cargarAvisos(ctx: Ctx, tipo: TipoCentro | null, ahora = new Date()): Promise<Avisos> {
  const abre = (href: string) => puedeAbrir(ctx.rol, tipo, href);
  const hoy = inicioDiaBogota(diaBogota(ahora));
  // El especialista solo recibe lo suyo o lo que aún no tiene profesional, igual que en Inicio.
  const citas: Prisma.CitaWhereInput = {
    organizationId: ctx.organizationId,
    ...(ctx.rol === "especialista" ? { OR: [{ profesionalId: ctx.usuario.id }, { profesionalId: null }] } : {}),
  };
  const deHoy = { gte: hoy, lt: new Date(hoy.getTime() + DIA) };
  // Mismo criterio que las secuencias: los doctores remitentes no cuentan como lead sin responder.
  const sinResponder: Prisma.LeadWhereInput = { ...alcanceLeads(ctx), tipo: "PACIENTE", etapa: "NUEVO", ultimoContactoEn: null, noContactar: false };
  const datosCita = { id: true, inicio: true, sala: { select: { nombre: true } }, paciente: { select: { nombre: true } } } as const;

  const [pendientesHoy, porAgendar, leads, llegaron, porConfirmar, nuevos] = await Promise.all([
    abre("/agenda") ? prisma.cita.count({ where: { ...citas, inicio: deHoy, estado: { in: ["PROGRAMADA", "CONFIRMADA", "LLEGO", "EN_ATENCION"] } } }) : 0,
    abre("/ordenes") && ctx.rol !== "doctor_remitente" && abre("/agenda") ? prisma.orden.count({ where: filtroPorAgendar(ctx.organizationId) }) : 0,
    abre("/crm") ? prisma.lead.count({ where: sinResponder }) : 0,
    abre("/agenda") ? prisma.cita.findMany({ where: { ...citas, inicio: deHoy, estado: "LLEGO" }, select: datosCita, orderBy: { inicio: "asc" }, take: MAX }) : [],
    abre("/agenda") ? prisma.cita.findMany({ where: { ...citas, inicio: { gte: ahora, lt: new Date(ahora.getTime() + DIA) }, estado: "PROGRAMADA" }, select: datosCita, orderBy: { inicio: "asc" }, take: MAX }) : [],
    abre("/crm") ? prisma.lead.findMany({ where: sinResponder, select: { id: true, nombre: true, creadoEn: true }, orderBy: { creadoEn: "asc" }, take: MAX }) : [],
  ]);

  const deCita = (tipoAviso: "llego" | "confirmar", verbo: string) => (c: (typeof llegaron)[number]): Aviso => {
    const { fecha, minutos } = utcABogota(c.inicio);
    return {
      id: `${tipoAviso}-${c.id}`, tipo: tipoAviso, titulo: `${c.paciente ? nombrePropio(c.paciente.nombre) : "Paciente sin ficha"} ${verbo}`,
      detalle: `Cita de ${fecha === hoyBogota(ahora) ? "hoy" : "mañana"}, ${horaTexto(minutos)} · ${c.sala.nombre}`, href: `/agenda?fecha=${fecha}`,
    };
  };
  return {
    contadores: { "/agenda": pendientesHoy, "/ordenes": porAgendar, "/crm": leads },
    avisos: [
      ...llegaron.map(deCita("llego", "llegó")),
      ...porConfirmar.map(deCita("confirmar", "no ha confirmado")),
      ...nuevos.map((l): Aviso => ({ id: `lead-${l.id}`, tipo: "lead", titulo: `${nombrePropio(l.nombre)} espera respuesta`, detalle: `Lead desde ${haceDias(l.creadoEn, ahora)}`, href: `/crm/leads/${l.id}` })),
    ],
  };
}

const nombrePropio = (s: string) => s.toLowerCase().replace(/(^|\s)\p{L}/gu, (l) => l.toUpperCase());

function haceDias(d: Date, ahora: Date) {
  const n = Math.round((Date.parse(hoyBogota(ahora)) - Date.parse(hoyBogota(d))) / DIA);
  return n <= 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`;
}

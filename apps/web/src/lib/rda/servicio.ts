// Carga de datos (siempre filtrados por organizationId), mapeo y validación del RDA de una evolución firmada.
import { prisma } from "@dent-view/db";
import { hashEvolucion } from "../evolucion-hash";
import { type BundleFhir, ErrorMapeoRda, mapearRda } from "./mapear";
import { conectorRda } from "./registro";
import { validarRda } from "./validar";

export type ResultadoRda =
  | { estado: "no_encontrada" }
  | { estado: "sin_firmar" }
  | { estado: "incompleta"; faltan: string[] }
  | { estado: "ok"; bundle: BundleFhir; pacienteId: string; folio: number };

export async function exportarRda({ organizationId, evolucionId }: { organizationId: string; evolucionId: string }): Promise<ResultadoRda> {
  const fila = await prisma.evolucionClinica.findFirst({
    where: { id: evolucionId, organizationId },
    include: { paciente: { include: { persona: true } }, orden: { include: { items: true } }, adendas: { orderBy: { firmadaEn: "asc" } } },
  });
  if (!fila) {
    const borrador = await prisma.borradorEvolucion.findFirst({ where: { id: evolucionId, organizationId }, select: { id: true } });
    return { estado: borrador ? "sin_firmar" : "no_encontrada" };
  }
  if (hashEvolucion(fila) !== fila.hashContenido) return { estado: "incompleta", faltan: ["la verificación de integridad (la evolución fue alterada)"] };

  const ids = (Array.isArray(fila.serviciosRealizados) ? (fila.serviciosRealizados as { servicioId?: unknown }[]) : []).flatMap((s) => (typeof s.servicioId === "string" ? [s.servicioId] : []));
  const [fact, centro, org, servicios] = await Promise.all([
    prisma.configFacturacion.findUnique({ where: { organizationId } }),
    prisma.configCentro.findUnique({ where: { organizationId } }),
    prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }),
    ids.length ? prisma.servicio.findMany({ where: { id: { in: ids }, organizationId }, select: { nombre: true, codigoCups: true } }) : [],
  ]);
  const cups = new Map<string, string>();
  for (const i of fila.orden?.items ?? []) if (i.codigoCups) cups.set(i.codigoCups, i.nombre);
  for (const s of servicios) if (s.codigoCups) cups.set(s.codigoCups, s.nombre);
  const dx = Array.isArray(fila.diagnosticosCie10) ? (fila.diagnosticosCie10 as { codigo?: unknown; descripcion?: unknown }[]) : [];

  let bundle: BundleFhir;
  try {
    bundle = mapearRda({
      prestador: { codigoPrestador: fact?.codigoPrestador ?? null, nombre: fact?.razonSocial || centro?.nombre || org?.name || "Centro", nit: fact?.nit ?? null },
      paciente: { id: fila.pacienteId, nombre: fila.paciente.nombre, tipoDoc: fila.paciente.persona.tipoDocumento, numDoc: fila.paciente.persona.numeroDocumento, sexo: fila.paciente.sexo, fechaNacimiento: fila.paciente.fechaNacimiento },
      evolucion: {
        id: fila.id, folio: fila.folio, firmadaEn: fila.firmadaEn, motivoConsulta: fila.motivoConsulta, hallazgos: fila.hallazgos, procedimiento: fila.procedimiento, plan: fila.plan, indicaciones: fila.indicaciones,
        diagnosticos: dx.flatMap((d) => (typeof d.codigo === "string" && d.codigo ? [{ codigo: d.codigo, descripcion: typeof d.descripcion === "string" ? d.descripcion : null }] : [])),
        adendas: fila.adendas.map((a) => ({ texto: a.texto, firmante: a.firmanteNombre, fecha: a.firmadaEn })),
      },
      profesional: { id: fila.firmanteId, nombre: fila.firmanteNombre, tarjeta: fila.firmanteTarjeta },
      orden: fila.orden ? { id: fila.orden.id, numero: fila.orden.numero } : null,
      cups: [...cups].map(([codigo, descripcion]) => ({ codigo, descripcion })),
    }, new Date());
  } catch (e) {
    if (e instanceof ErrorMapeoRda) return { estado: "incompleta", faltan: e.faltan };
    throw e;
  }
  if (!validarRda(bundle).ok) return { estado: "incompleta", faltan: ["una estructura válida (error interno del RDA)"] };
  return { estado: "ok", bundle, pacienteId: fila.pacienteId, folio: fila.folio };
}

/** Envío por el conector activo (por defecto desactivado: sin red). Aún sin llamador en producción. */
export const enviarRda = (bundle: BundleFhir) => conectorRda().enviar(bundle);

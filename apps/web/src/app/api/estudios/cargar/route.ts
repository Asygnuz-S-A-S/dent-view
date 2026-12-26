import { prisma } from "@dent-view/db";
import { DICOM_MAX_BYTES, ESTADOS_ORDEN_CARGA, normalizarPatientId } from "@/lib/estudios-carga";
import { extraerDicomDeZip, ZipInvalido } from "@/lib/estudios-zip";
import { limitarIp } from "@/lib/entrega";
import { registrarEvento } from "@/lib/eventos";
import { sincronizarPlanConOrden } from "@/lib/planes-servidor";
import { mismoOrigen } from "@/lib/imagenes-servidor";
import { CONTENT_TYPE, CuerpoDemasiadoGrande, decidirEstudio, etiquetaCentro, inspeccionarCuerpo, tipoDeclarado } from "@/lib/ingesta";
import { CLINICOS } from "@/lib/roles";
import { contextoActivo } from "@/lib/sesion";
import { encolarWebhooks } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

type Instancia = { ID: string; ParentStudy: string; Status: string };
const porUsuario = new Map<string, number[]>(); // shortcut: en memoria del proceso (ver limitarIp)
const orthanc = (path: string, init?: RequestInit) => fetch(`${process.env.ORTHANC_URL}${path}`, init);
const leer = async <T>(path: string, init?: RequestInit) => {
  const res = await orthanc(path, init);
  if (!res.ok) throw new Error(`Orthanc ${path}: ${res.status}`);
  return (await res.json()) as T;
};
class Choque extends ZipInvalido {
  constructor() { super("Este estudio ya está registrado para otro paciente o centro"); }
}
const buscarEnBd = (db: Pick<typeof prisma, "estudio">, uid: string) =>
  db.estudio.findUnique({ where: { studyInstanceUid: uid }, select: { id: true, organizationId: true, pacienteId: true, ordenId: true } });
const fechaDicom = (da?: string) => (da && /^\d{8}$/.test(da) ? new Date(`${da.slice(0, 4)}-${da.slice(4, 6)}-${da.slice(6)}T00:00:00Z`) : null);

/**
 * Carga de un DICOM (.dcm) o un ZIP de DICOM desde la web (hasta 1 GB), por streaming hacia Orthanc.
 * ?pacienteId=…&ordenId=… (la orden es opcional). Regla de PatientID: el estudio queda SIEMPRE con el documento del paciente elegido
 * (si el DICOM trae otro PatientID se reescribe en Orthanc conservando los UID) y con la etiqueta del centro de la sesión, así que
 * nunca puede quedar asociado a un paciente de otro centro. El resto de los datos clínicos del DICOM no se modifica.
 */
export async function POST(req: Request) {
  const ctx = await contextoActivo();
  if (!ctx || ctx.usuario.debeCambiarClave) return new Response(null, { status: 401 });
  if (!(CLINICOS as readonly string[]).includes(ctx.rol)) return new Response(null, { status: 403 });
  if (!mismoOrigen(req)) return Response.json({ error: "Origen no permitido" }, { status: 403 });
  if (!limitarIp(porUsuario, ctx.usuario.id, Date.now(), 30, 10 * 60_000)) return Response.json({ error: "Demasiadas subidas. Inténtalo en unos minutos." }, { status: 429 });
  if (Number(req.headers.get("content-length")) > DICOM_MAX_BYTES) return Response.json({ error: "El archivo supera 1 GB" }, { status: 413 });

  const q = new URL(req.url).searchParams;
  const pacienteId = q.get("pacienteId"), ordenId = q.get("ordenId") || null;
  const org = ctx.organizationId;
  // Todo acotado al centro: un id ajeno es indistinguible de uno inexistente.
  const [paciente, orden] = await Promise.all([
    pacienteId ? prisma.pacienteTenant.findFirst({ where: { id: pacienteId, organizationId: org }, select: { id: true, persona: { select: { tipoDocumento: true, numeroDocumento: true } } } }) : null,
    pacienteId && ordenId ? prisma.orden.findFirst({ where: { id: ordenId, organizationId: org, pacienteId, estado: { in: [...ESTADOS_ORDEN_CARGA] } }, select: { id: true, estado: true } }) : null,
  ]);
  if (!paciente || (ordenId && !orden)) return Response.json({ error: "Paciente u orden no encontrado" }, { status: 404 });
  const patientId = normalizarPatientId(paciente.persona.numeroDocumento);
  // El worker vincula por PatientID asumiendo tipo CC: con otro tipo de documento crearía un paciente duplicado.
  if (!patientId || paciente.persona.tipoDocumento !== "CC") return Response.json({ error: "Los estudios DICOM solo se cargan por la web a pacientes con cédula (CC). Usa la estación de ingesta." }, { status: 422 });

  const declarado = tipoDeclarado(req.headers.get("content-type"));
  if (!declarado || !req.body) return Response.json({ error: "Envía application/dicom o application/zip" }, { status: 415 });
  const { tipo, flujo } = await inspeccionarCuerpo(req.body, DICOM_MAX_BYTES);
  if (tipo !== declarado) { await flujo.cancel(); return Response.json({ error: "El contenido no es un DICOM ni un ZIP válido" }, { status: 415 }); }

  const etiqueta = etiquetaCentro(org);
  const nuevas = new Map<string, Instancia>(); // instancias que ESTA subida agregó (para retirarlas si algo falla)
  const etiquetados = new Set<string>();
  // Estudios (con su UID, que /modify no cambia) sin fila al recibir su primera instancia.
  const sinFila = new Map<string, string>();
  const subirInstancia = async (cuerpo: BodyInit, nombre: string) => {
    const res = await orthanc("/instances", { method: "POST", body: cuerpo, headers: { "Content-Type": CONTENT_TYPE.dicom }, duplex: "half" } as RequestInit);
    if (res.status === 400) throw new ZipInvalido(`Orthanc rechazó ${nombre}`);
    if (!res.ok) throw new Error("Orthanc no disponible");
    const i = (await res.json()) as Instancia;
    if (i.Status === "Success") nuevas.set(i.ID, i);
    // Se etiqueta de inmediato: un estudio sin etiqueta podría ser asignado por el worker al centro por defecto.
    if (!etiquetados.has(i.ParentStudy)) {
      // Si el estudio ya es de otro centro (mismo StudyInstanceUID) no se etiqueta: se rechaza antes de tocar sus etiquetas.
      const previo = await leer<{ Labels?: string[]; MainDicomTags: { StudyInstanceUID: string } }>(`/studies/${i.ParentStudy}`);
      const fila = await buscarEnBd(prisma, previo.MainDicomTags.StudyInstanceUID);
      if (decidirEstudio({ etiquetas: previo.Labels, organizationIdBd: fila?.organizationId ?? null, organizationId: org }) === "conflicto") throw new Choque();
      if (!(await orthanc(`/studies/${i.ParentStudy}/labels/${etiqueta}`, { method: "PUT" })).ok) throw new Error("No se pudo etiquetar el estudio");
      etiquetados.add(i.ParentStudy);
      if (!fila) sinFila.set(i.ParentStudy, previo.MainDicomTags.StudyInstanceUID);
    }
    return i;
  };
  // El worker registra un estudio a los pocos segundos de su última instancia, a veces antes de que termine la subida:
  // si ahora tiene fila (o no se puede saber), se conservan todas sus instancias.
  const retirar = async () => {
    const conservar = new Set<string>();
    for (const [studyId, uid] of sinFila) {
      const fila = await buscarEnBd(prisma, uid).catch(() => "desconocida" as const);
      // La fila de otro centro no protege lo subido aquí: el worker la dejaría apuntando a estas imágenes.
      if (fila === "desconocida" || fila?.organizationId === org) conservar.add(studyId);
    }
    await Promise.all([...nuevas.values()].filter((i) => !conservar.has(i.ParentStudy)).map((i) => orthanc(`/instances/${i.ID}`, { method: "DELETE" }).catch(() => null)));
  };

  const estudiosOrthanc = new Set<string>();
  try {
    if (tipo === "dicom") estudiosOrthanc.add((await subirInstancia(flujo, "el archivo")).ParentStudy);
    else await extraerDicomDeZip(flujo, async (nombre, datos) => void estudiosOrthanc.add((await subirInstancia(datos as unknown as BodyInit, nombre)).ParentStudy));
  } catch (e) {
    await retirar();
    if (e instanceof CuerpoDemasiadoGrande || (e as Error).cause instanceof CuerpoDemasiadoGrande) return Response.json({ error: "El archivo supera 1 GB" }, { status: 413 });
    if (e instanceof ZipInvalido) return Response.json({ error: e.message }, { status: e instanceof Choque ? 409 : 422 });
    console.error("cargar estudio: error enviando a Orthanc", e);
    return Response.json({ error: "No se pudo cargar el estudio" }, { status: 502 });
  }

  type EstudioOrthanc = { Labels?: string[]; MainDicomTags: { StudyInstanceUID: string; StudyDescription?: string; StudyDate?: string }; PatientMainDicomTags?: { PatientID?: string } };
  type EnBd = { pacienteId: string | null; organizationId: string } | null;
  // Choque de UID con otro centro (etiquetas o BD) o ya registrado para otro paciente: se retira lo que se subió y no se toca lo existente.
  const comprobarChoque = (etiquetas: string[] | undefined, enBd: EnBd) => {
    if (decidirEstudio({ etiquetas, organizationIdBd: enBd?.organizationId ?? null, organizationId: org }) === "conflicto" || (enBd?.pacienteId && enBd.pacienteId !== paciente.id))
      throw new Choque();
  };

  const resultado: { studyInstanceUid: string; estudioId: string; instancias: number }[] = [];
  // `propio`: el estudio nació entero en esta subida, así que se puede borrar completo si algo falla.
  const estudios: { studyId: string; est: EstudioOrthanc; propio: boolean; id: string; idNuevo?: string; modalidad: string | null }[] = [];
  try {
    // Fase 1, solo lectura: todos los choques se deciden antes de modificar nada.
    for (const studyId of estudiosOrthanc) {
      const est = await leer<EstudioOrthanc>(`/studies/${studyId}`);
      const uid = est.MainDicomTags.StudyInstanceUID;
      const enBd = await buscarEnBd(prisma, uid);
      comprobarChoque(est.Labels, enBd);
      // Otro estudio de Orthanc con el mismo UID (distinto PatientID) puede ser de otro centro y aún no tener fila.
      const mismos = (await leer<{ ID: string; Type: string }[]>("/tools/lookup", { method: "POST", body: uid })).filter((r) => r.Type === "Study" && r.ID !== studyId);
      for (const r of mismos) comprobarChoque((await leer<{ Labels?: string[] }>(`/studies/${r.ID}`)).Labels, enBd);
      const propio = !enBd && mismos.length === 0
        && (await leer<{ ID: string }[]>(`/studies/${studyId}/instances`)).every((i) => nuevas.has(i.ID));
      estudios.push({ studyId, est, propio, id: studyId, modalidad: null });
    }
    // Fase 2: Orthanc.
    for (const e of estudios) {
      if ((e.est.PatientMainDicomTags?.PatientID ?? "").trim() !== patientId) {
        const m = await orthanc(`/studies/${e.studyId}/modify`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ Replace: { PatientID: patientId }, Keep: ["StudyInstanceUID", "SeriesInstanceUID", "SOPInstanceUID"], Force: true, KeepSource: false, KeepLabels: true }),
        });
        if (!m.ok) throw new Error(`Orthanc no pudo asociar el estudio al paciente (${m.status})`);
        e.id = e.idNuevo = ((await m.json()) as { ID: string }).ID;
        // El id cambió: una fila existente no debe quedar apuntando al anterior aunque falle lo que sigue.
        await prisma.estudio.updateMany({ where: { studyInstanceUid: e.est.MainDicomTags.StudyInstanceUID, organizationId: org }, data: { orthancId: e.id } });
        if (!(await orthanc(`/studies/${e.id}/labels/${etiqueta}`, { method: "PUT" })).ok) throw new Error("No se pudo etiquetar el estudio");
      }
      const series = await leer<{ MainDicomTags: { Modality?: string } }[]>(`/studies/${e.id}/series`);
      e.modalidad = [...new Set(series.map((s) => s.MainDicomTags.Modality).filter(Boolean))].join("/") || null;
    }
    // Fase 3: BD, todo o nada.
    const registrados = await prisma.$transaction(async (tx) => {
      const filas: { estudioId: string; modalidad: string | null; esNuevo: boolean }[] = [];
      for (const e of estudios) {
        const uid = e.est.MainDicomTags.StudyInstanceUID;
        const enBd = await buscarEnBd(tx, uid); // el worker pudo registrarlo mientras tanto
        comprobarChoque(e.est.Labels, enBd);
        // Se registra ya (el worker solo completa datos técnicos): así la orden elegida se respeta y no se vincula "la más reciente".
        const estudio = enBd
          ? await tx.estudio.update({ where: { id: enBd.id }, data: { orthancId: e.id, pacienteId: paciente.id, ...(orden && !enBd.ordenId && { ordenId: orden.id }) } })
          : await tx.estudio.create({ data: { organizationId: org, pacienteId: paciente.id, ordenId: orden?.id ?? null, studyInstanceUid: uid, orthancId: e.id, modalidad: e.modalidad, descripcion: e.est.MainDicomTags.StudyDescription ?? null, fechaEstudio: fechaDicom(e.est.MainDicomTags.StudyDate), estado: "ASIGNADO" } });
        await registrarEvento({ organizationId: org, pacienteId: paciente.id, actorId: ctx.usuario.id, tipo: "estudio.cargado", detalle: { estudioId: estudio.id, ordenId: orden?.id ?? null, origen: "web", tipo } }, tx);
        filas.push({ estudioId: estudio.id, modalidad: e.modalidad, esNuevo: !enBd });
        resultado.push({ studyInstanceUid: uid, estudioId: estudio.id, instancias: [...nuevas.values()].filter((i) => i.ParentStudy === e.studyId).length });
      }
      if (orden?.estado === "AGENDADA" && estudios.length) {
        const { count } = await tx.orden.updateMany({ where: { id: orden.id, estado: "AGENDADA" }, data: { estado: "TOMADA" } });
        if (count === 1) await sincronizarPlanConOrden(tx, { organizationId: org, ordenId: orden.id, estadoOrden: "TOMADA" });
      }
      return filas;
    });
    for (const { estudioId, modalidad, esNuevo } of registrados) {
      if (esNuevo) await encolarWebhooks(prisma, { organizationId: org, evento: "estudio.recibido", pacienteId: paciente.id, datos: { estudioId, modalidad, estado: "ASIGNADO" } }).catch((e) => console.error("No se pudo encolar estudio.recibido", e));
    }
  } catch (e) {
    await retirar();
    // El worker u otra carga pudieron registrarlo entre tanto: con fila, o sin poder saberlo, ya no se borra.
    for (const x of estudios) {
      if (x.propio && (await buscarEnBd(prisma, x.est.MainDicomTags.StudyInstanceUID).catch(() => true))) x.propio = false;
    }
    // /modify cambia los ids: lo modificado solo se borra si el estudio es propio; nunca uno que ya existía.
    for (const { idNuevo, propio } of estudios) {
      if (!idNuevo) continue;
      if (propio) await orthanc(`/studies/${idNuevo}`, { method: "DELETE" }).catch((err) => console.error(`cargar estudio: no se pudo borrar el estudio ${idNuevo}`, err));
      else console.warn(`cargar estudio: el estudio ${idNuevo} quedó modificado en Orthanc; no se borra porque ya existía o está registrado`);
    }
    if (e instanceof ZipInvalido) return Response.json({ error: e.message }, { status: 409 });
    console.error("cargar estudio: error registrando", e);
    return Response.json({ error: "No se pudo registrar el estudio" }, { status: 502 });
  }
  return Response.json({ estudios: resultado });
}

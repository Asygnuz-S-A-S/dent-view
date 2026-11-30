// Aviso por correo de una solicitud de demo: directo al conector (la cola de mensajes es por centro) y sin datos del visitante.
import { conectores } from "./conectores";
import { correoValido } from "./correo/plantilla";
import { urlSitio } from "./rutas-publicas";

export const ASUNTO_AVISO_DEMO = "Nueva solicitud de demo";

/** Nunca lanza: la fila guardada es la fuente de verdad. Sin CORREO_SOLICITUDES_DEMO solo deja un log sin datos personales. */
export async function avisarSolicitudDemo(id: string) {
  const para = process.env.CORREO_SOLICITUDES_DEMO?.trim();
  if (!para || !correoValido(para)) {
    console.info("Solicitud de demo guardada sin aviso por correo", { id });
    return;
  }
  try {
    await conectores.CORREO.enviar({ para, asunto: ASUNTO_AVISO_DEMO, cuerpo: `Llegó una nueva solicitud de demo. Revísala en ${urlSitio()}/plataforma.` });
  } catch (e) {
    console.error("No se pudo enviar el aviso de solicitud de demo:", e instanceof Error ? e.message : e);
  }
}

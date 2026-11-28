import { registrarAcceso } from "@/lib/bitacora";
import { registrarEvento } from "@/lib/eventos";
import { puedeLeerEvolucion } from "@/lib/evolucion";
import { exportarRda } from "@/lib/rda/servicio";
import { contextoActivo, modulosHabilitadoEnCentro } from "@/lib/sesion";

export const dynamic = "force-dynamic";
const sinCache = { "Cache-Control": "private, no-store" };
const json = (cuerpo: unknown, status: number) => Response.json(cuerpo, { status, headers: sinCache });

/** Descarga del RDA (FHIR R4) de una evolución firmada. 404 si no es rol médico, el módulo no aplica o la evolución es de otro centro. */
export async function GET(_req: Request, { params }: { params: Promise<{ evolucionId: string }> }) {
  const ctx = await contextoActivo();
  if (!ctx || ctx.usuario.debeCambiarClave) return new Response(null, { status: 401, headers: sinCache });
  const org = ctx.organizationId;
  if (!puedeLeerEvolucion(ctx.rol) || !(await modulosHabilitadoEnCentro(org, "evolucion"))) return json({ error: "No encontrado" }, 404);
  const evolucionId = (await params).evolucionId;
  const r = await exportarRda({ organizationId: org, evolucionId });
  if (r.estado === "no_encontrada") return json({ error: "No encontrado" }, 404);
  if (r.estado === "sin_firmar") return json({ error: "La evolución no está firmada", faltan: ["la firma de la evolución"] }, 422);
  if (r.estado === "incompleta") return json({ error: "La evolución no se puede exportar", faltan: r.faltan }, 422);
  await registrarEvento({ organizationId: org, pacienteId: r.pacienteId, actorId: ctx.usuario.id, tipo: "rda.exportada", detalle: { evolucionId, folio: r.folio, formato: "fhir-r4" } });
  await registrarAcceso(ctx, r.pacienteId, "rda", { evolucionId });
  return new Response(JSON.stringify(r.bundle, null, 2), {
    headers: { "Content-Type": "application/fhir+json; charset=utf-8", "Content-Disposition": `attachment; filename="rda-folio-${r.folio}.json"`, "X-Content-Type-Options": "nosniff", ...sinCache },
  });
}

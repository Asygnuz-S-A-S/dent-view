import { NextResponse } from "next/server";
import { aCsv, movimientosBeneficio } from "@/lib/convenio-beneficio-datos";
import { registrarEvento } from "@/lib/eventos";
import { ADMIN } from "@/lib/roles";
import { contextoActivo } from "@/lib/sesion";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";
import { moduloHabilitado } from "@/lib/tipo-centro";

export const dynamic = "force-dynamic";

/** CSV de los movimientos con los mismos filtros de la pantalla. Solo admin_tenant del centro activo; sin contenido clínico. */
export async function GET(req: Request) {
  const ctx = await contextoActivo();
  if (!ctx || !(ADMIN as readonly string[]).includes(ctx.rol)) return new NextResponse("No autorizado", { status: 403 });
  if (!moduloHabilitado(await tipoDeCentro(ctx.organizationId), "convenios")) return new NextResponse("No disponible", { status: 404 });
  const q = new URL(req.url).searchParams;
  const { filas } = await movimientosBeneficio(ctx.organizationId, { mes: q.get("mes") ?? undefined, convenioId: q.get("cliente") ?? undefined, estado: q.get("estado") ?? undefined, servicioId: q.get("servicio") ?? undefined });
  await registrarEvento({ organizationId: ctx.organizationId, actorId: ctx.usuario.id, tipo: "convenio.beneficio_exportado", detalle: { filas: filas.length } });
  return new NextResponse(aCsv(filas), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="beneficios-convenios.csv"' } });
}

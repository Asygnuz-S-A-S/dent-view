import { NextResponse } from "next/server";
import { cargarAvisos } from "@/lib/avisos";
import { exigirContexto } from "@/lib/sesion";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";

export const dynamic = "force-dynamic";

/** Pendientes del usuario en su centro activo; la campana los vuelve a pedir mientras la app está abierta. */
export async function GET() {
  const ctx = await exigirContexto();
  return NextResponse.json(await cargarAvisos(ctx, await tipoDeCentro(ctx.organizationId)), { headers: { "Cache-Control": "no-store" } });
}

import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Solo PRESENCIA de la cookie de sesión (sin base de datos): la landing es estática y rotula el botón con esto desde el cliente.
export function GET(req: NextRequest) {
  return NextResponse.json({ conSesion: !!getSessionCookie(req) }, { headers: { "Cache-Control": "no-store" } });
}

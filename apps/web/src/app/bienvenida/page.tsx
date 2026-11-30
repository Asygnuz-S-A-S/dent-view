import { redirect } from "next/navigation";
import { Asistente } from "@/components/bienvenida/asistente";
import { pasosBienvenida } from "@/lib/bienvenida";
import { debeActivarMfa } from "@/lib/perfil";
import { contextoActivo, obtenerSesion } from "@/lib/sesion";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bienvenida", robots: { index: false, follow: false } };

export default async function Bienvenida() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/ingresar");
  const { user } = sesion;
  const superadmin = user.role === "admin";
  const destino = superadmin ? "/plataforma" : "/inicio";
  // Una suplantación nunca pasa por aquí: el superadmin ya hizo su propio onboarding.
  if (sesion.session.impersonatedBy) redirect(destino);
  const debeMfa = debeActivarMfa(user, superadmin ? null : ((await contextoActivo())?.rol ?? null), false);
  const pasos = pasosBienvenida({ debeCambiarClave: !!user.debeCambiarClave, debeMfa });
  if (pasos.length === 2) redirect(destino); // solo bienvenida y listo: nada pendiente
  return <Asistente nombre={user.name} pasos={pasos} destino={destino} />;
}

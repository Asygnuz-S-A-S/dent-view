import { PauseCircle } from "lucide-react";
import { redirect } from "next/navigation";
import { BotonSalir } from "@/components/plataforma/boton-salir";
import { Logo } from "@/components/marca/logo";
import { obtenerSesion, sesionDeCentroSuspendido } from "@/lib/sesion";

export const dynamic = "force-dynamic";
export const metadata = { title: "Centro suspendido", robots: { index: false, follow: false } };

export default async function Suspendido() {
  if (!(await obtenerSesion())) redirect("/ingresar");
  // Quien no está bloqueado no tiene nada que hacer aquí.
  if (!(await sesionDeCentroSuspendido())) redirect("/inicio");
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo variante="simbolo" className="h-10" />
      <PauseCircle className="size-8 text-muted-foreground" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight">Tu centro está suspendido</h1>
      <p className="max-w-sm text-sm text-muted-foreground">El acceso al centro está pausado. Contacta a Mesial Hub para reactivarlo.</p>
      <BotonSalir />
    </main>
  );
}

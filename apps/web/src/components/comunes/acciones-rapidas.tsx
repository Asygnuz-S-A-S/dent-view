import { CalendarPlus, ClipboardPlus, HandCoins } from "lucide-react";
import Link from "next/link";
import { NuevoPaciente } from "@/components/inicio/nuevo-paciente";
import { Button } from "@/components/ui/button";
import { accionesPerfil, puedeAbrir } from "@/lib/menu-perfil";
import { GESTION } from "@/lib/roles";
import type { TipoCentro } from "@/lib/tipo-centro";
import { cn } from "@/lib/utils";

const ITEM = "flex h-11 min-w-11 items-center justify-center gap-2 rounded-3xl px-3.5 text-sm font-medium text-foreground/75 outline-none transition duration-200 hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-safe:active:scale-96 [&_svg]:size-4.5 [&_svg]:shrink-0";
const PRINCIPAL = "bg-primary text-primary-foreground shadow-sm hover:bg-primary/88 hover:text-primary-foreground";
const TEXTO = "hidden @3xl/barra:inline";

/** Lo que cada rol crea a diario, siempre a mano en la barra superior (en móvil van en Inicio: ver AccionesMovil). */
export function AccionesRapidas({ rol, tipo }: { rol: string; tipo: TipoCentro | null }) {
  const puede = new Set<string>(accionesPerfil(rol, tipo).map((a) => a.id));
  const cobra = (GESTION as readonly string[]).includes(rol) && puedeAbrir(rol, tipo, "/facturacion");
  if (!puede.size && !cobra) return null;
  return (
    <div role="group" aria-label="Acciones rápidas" className="flex items-center rounded-3xl bg-card/55 shadow-xs max-md:hidden">
      {puede.has("cita") && <Link href="/agenda?nueva=1" aria-label="Nueva cita" className={cn(ITEM, PRINCIPAL)}><CalendarPlus aria-hidden /><span className={TEXTO}>Nueva cita</span></Link>}
      {puede.has("paciente") && <NuevoPaciente etiqueta="Crear paciente" className={ITEM}><span className={TEXTO}>Paciente</span></NuevoPaciente>}
      {puede.has("orden") && <Link href="/ordenes/nueva" aria-label="Crear orden" className={cn(ITEM, !puede.has("cita") && PRINCIPAL)}><ClipboardPlus aria-hidden /><span className={TEXTO}>Orden</span></Link>}
      {cobra && <Link href="/facturacion/nueva" aria-label="Cobrar" className={ITEM}><HandCoins aria-hidden /><span className={TEXTO}>Cobrar</span></Link>}
    </div>
  );
}

/** Las mismas acciones como botones de Inicio, solo en móvil. */
export function AccionesMovil({ rol, tipo }: { rol: string; tipo: TipoCentro | null }) {
  const puede = new Set<string>(accionesPerfil(rol, tipo).map((a) => a.id));
  return (
    <div className="flex flex-wrap gap-2 md:hidden">
      {puede.has("cita") && <Button asChild><Link href="/agenda?nueva=1"><CalendarPlus /> Nueva cita</Link></Button>}
      {puede.has("paciente") && <NuevoPaciente />}
      {puede.has("orden") && <Button asChild variant={puede.has("cita") ? "outline" : "default"}><Link href="/ordenes/nueva"><ClipboardPlus /> Nueva orden</Link></Button>}
    </div>
  );
}

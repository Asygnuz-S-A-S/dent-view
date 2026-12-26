import { Activity, CalendarClock, ClipboardList, FileImage, FileText, HandCoins, Send, ShieldCheck, UserRound, PhoneCall, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { fechaHoraCompleta } from "@/lib/fechas";
import { ETIQUETA_TIPO_HOJA, type EntradaHoja, type TipoHoja } from "@/lib/pacientes-hoja";

const ICONOS: Record<TipoHoja, LucideIcon> = {
  orden: ClipboardList, cita: CalendarClock, estudio: FileImage, informe: FileText, entrega: Send,
  pago: HandCoins, consentimiento: ShieldCheck, seguimiento: PhoneCall, paciente: UserRound,
};

/** `compacta`: omite el tipo cuando el título ya lo dice («Cita en…», «Pago de…»). */
export function HojaDeVida({ entradas, compacta }: { entradas: EntradaHoja[]; compacta?: boolean }) {
  if (!entradas.length) return <p className="py-8 text-center text-sm text-muted-foreground">No hay eventos para mostrar.</p>;
  return (
    <ol className="space-y-4">
      {entradas.map((e) => {
        const Icono = ICONOS[e.tipo] ?? Activity;
        // La primera palabra del título contra el tipo: «Cita» / «Citas», «Orden» / «Órdenes».
        const plano = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
        const repetido = compacta && plano(ETIQUETA_TIPO_HOJA[e.tipo]).startsWith(plano(e.titulo.split(" ")[0]!));
        return (
          <li key={e.id} className="flex gap-3 break-inside-avoid">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted"><Icono className="size-4" aria-hidden /></span>
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {e.href ? <Link href={e.href} className="underline-offset-4 hover:underline print:no-underline">{e.titulo}</Link> : e.titulo}
              </p>
              {e.detalle && <p className="text-sm text-muted-foreground">{e.detalle}</p>}
              <p className="text-xs text-muted-foreground">{repetido ? "" : `${ETIQUETA_TIPO_HOJA[e.tipo]} · `}{fechaHoraCompleta(e.fecha)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

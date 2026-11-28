import { Scale } from "lucide-react";
import Link from "next/link";
import { avisosCumplimiento, DIAS_AVISO, type FilaCumplimiento } from "@/lib/cumplimiento";

/** Aviso del inicio del admin: obligaciones vencidas o que vencen en 90 días o menos. Sin nada que avisar, no pinta. */
export function AvisoCumplimiento({ items }: { items: FilaCumplimiento[] }) {
  const { vencidas, porVencer } = avisosCumplimiento(items);
  if (!vencidas && !porVencer) return null;
  const partes = [
    vencidas && `${vencidas} ${vencidas === 1 ? "obligación vencida" : "obligaciones vencidas"}`,
    porVencer && `${porVencer} ${porVencer === 1 ? "obligación vence" : "obligaciones vencen"} en ${DIAS_AVISO} días o menos`,
  ].filter(Boolean);
  return (
    <div role="status" data-testid="aviso-cumplimiento" className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-4 py-3 text-sm ${vencidas ? "bg-danger-soft text-danger-ink" : "bg-warning-soft text-warning-ink"}`}>
      <Scale className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1 font-medium">{partes.join(" y ")}.</p>
      <Link href="/cumplimiento" className="font-medium underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">Revisar cumplimiento</Link>
    </div>
  );
}

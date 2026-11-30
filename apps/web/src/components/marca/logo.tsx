import { cn } from "@/lib/utils";

/** Logo de Mesial Hub: SVG literales del kit (public/marca), variante clara u oscura según el tema (sin JS ni parpadeo). */
export function Logo({ variante = "horizontal", className }: { variante?: "horizontal" | "simbolo"; className?: string }) {
  const [w, h] = variante === "horizontal" ? [631, 100] : [256, 256]; // tamaño intrínseco del SVG: evita el salto de diseño (CLS)
  const [claro, oscuro] =
    variante === "horizontal"
      ? ["mesial-hub-horizontal", "mesial-hub-horizontal-blanco"]
      : ["mesial-hub-simbolo", "mesial-hub-simbolo-blanco-coral"];
  return (
    <span data-marca="logo" className={cn("inline-flex shrink-0", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/marca/${claro}.svg`} alt="Mesial Hub" width={w} height={h} draggable={false} className="h-full w-auto dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/marca/${oscuro}.svg`} alt="Mesial Hub" width={w} height={h} draggable={false} className="hidden h-full w-auto dark:block" />
    </span>
  );
}

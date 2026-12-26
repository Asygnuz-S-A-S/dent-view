"use client"

import Link from "next/link";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// Radix trata "" como "sin selección": la opción vacía ("Todos") usa este token para quedar marcada.
const TODOS = "__todos";

/** Control segmentado con enlaces reales (filtros por URL). Radix ToggleGroup aporta flechas y foco circular, sin aria-controls colgante. */
export function SegmentadoEnlaces({ etiqueta, valor, opciones }: { etiqueta: string; valor: string; opciones: { valor: string; texto: string; href: string }[] }) {
  return (
    <ToggleGroup type="single" variant="outline" spacing={0} aria-label={etiqueta} value={valor || TODOS} className="max-w-full min-w-0 justify-start overflow-x-auto [scrollbar-width:none]">
      {opciones.map((o) => (
        <ToggleGroupItem key={o.valor} value={o.valor || TODOS} className="max-md:h-11" asChild><Link href={o.href} transitionTypes={["filtro"]} onKeyDown={(e) => { if (e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }}>{o.texto}</Link></ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

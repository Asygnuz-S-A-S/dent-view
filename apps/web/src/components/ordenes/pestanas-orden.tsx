"use client";

import { MoreHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { addTransitionType, startTransition, useEffect, useRef, ViewTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type PestanaOrden = { valor: string; etiqueta: string; contenido: ReactNode };

/** Cambia ?tab= sin recargar el servidor (null lo quita). Next sincroniza useSearchParams con replaceState. */
export function cambiarPestana(valor: string | null) {
  const url = new URL(window.location.href);
  if (valor) url.searchParams.set("tab", valor); else url.searchParams.delete("tab");
  startTransition(() => {
    addTransitionType("pestana");
    window.history.replaceState(null, "", url);
  });
}

/**
 * Pestañas sincronizadas con ?tab= (la URL es la única fuente). Radix aporta roles tab y teclado.
 * Con `visibles`, solo las primeras van en la barra; el resto en «Más secciones» y la elegida ahí se suma al final.
 */
export function PestanasOrden({ pestanas, etiqueta = "Secciones de la orden", visibles }: { pestanas: PestanaOrden[]; etiqueta?: string; visibles?: number }) {
  const pedida = useSearchParams().get("tab");
  const valor = pestanas.some((p) => p.valor === pedida) ? pedida! : pestanas[0]!.valor;
  const cambiar = (v: string) => cambiarPestana(v === pestanas[0]!.valor ? null : v);
  const barra = visibles ? pestanas.filter((p, i) => i < visibles || p.valor === valor) : pestanas;
  const resto = visibles ? pestanas.slice(visibles) : [];
  // En móvil la barra se desplaza por dentro: la pestaña activa (p. ej. la elegida en «Más secciones») debe quedar a la vista.
  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const l = lista.current, t = l?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!l || !t) return;
    const fin = t.offsetLeft + t.offsetWidth;
    if (fin > l.scrollLeft + l.clientWidth) l.scrollLeft = fin - l.clientWidth;
    else if (t.offsetLeft < l.scrollLeft) l.scrollLeft = t.offsetLeft;
  }, [valor]);
  return (
    <Tabs value={valor} onValueChange={cambiar} className="space-y-4">
      <div className="flex min-w-0 items-center gap-2">
        <TabsList ref={lista} className="relative min-w-0 justify-start overflow-x-auto max-md:h-11!" aria-label={etiqueta}>
          {barra.map((p) => <TabsTrigger key={p.valor} value={p.valor} className="px-3">{p.etiqueta}</TabsTrigger>)}
        </TabsList>
        {resto.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost" className="shrink-0"><MoreHorizontal /> Más secciones</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {resto.map((p) => <DropdownMenuItem key={p.valor} className="max-md:min-h-11" onSelect={() => cambiar(p.valor)}>{p.etiqueta}</DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <ViewTransition default="none" update={{ pestana: "vt-fundido", default: "none" }}>
        <div>
          {pestanas.map((p) => <TabsContent key={p.valor} value={p.valor} className="space-y-6">{p.contenido}</TabsContent>)}
        </div>
      </ViewTransition>
    </Tabs>
  );
}

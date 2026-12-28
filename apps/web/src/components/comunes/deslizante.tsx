"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const ACTIVO = "[data-active=true], [data-state=active]";

/** Pastilla que viaja hasta el elemento activo de su contenedor (que debe ser `relative`): menú lateral y pestañas. */
export function Deslizante({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const pastilla = ref.current!, caja = pastilla.parentElement!;
    const medir = () => {
      const activo = [...caja.querySelectorAll<HTMLElement>(ACTIVO)].find((e) => e.offsetWidth);
      pastilla.style.opacity = activo ? "1" : "0";
      if (!activo) return;
      const a = activo.getBoundingClientRect(), c = caja.getBoundingClientRect();
      pastilla.style.translate = `${a.left - c.left - caja.clientLeft + caja.scrollLeft}px ${a.top - c.top - caja.clientTop + caja.scrollTop}px`;
      pastilla.style.width = `${a.width}px`;
      pastilla.style.height = `${a.height}px`;
      // La primera medida se coloca sin animar; desde entonces, el activo deja de pintar su fondo.
      if (!("deslizante" in caja.dataset)) { void pastilla.offsetWidth; caja.dataset.deslizante = ""; }
    };
    medir();
    const tamano = new ResizeObserver(medir);
    tamano.observe(caja);
    for (const h of caja.children) if (h !== pastilla) tamano.observe(h);
    const cambio = new MutationObserver(medir);
    cambio.observe(caja, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-active", "data-state", "hidden"] });
    return () => { tamano.disconnect(); cambio.disconnect(); };
  }, []);
  return <span ref={ref} aria-hidden className={cn("pointer-events-none absolute top-0 left-0 rounded-3xl bg-primary opacity-0 shadow-sm in-data-deslizante:transition-[translate,width,height,opacity] in-data-deslizante:duration-320 in-data-deslizante:ease-[cubic-bezier(0.2,0.8,0.2,1)]", className)} />;
}

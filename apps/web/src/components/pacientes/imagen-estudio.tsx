"use client";

import { Box, ChevronLeft, ChevronRight, Eye, ImageIcon, LayoutGrid } from "lucide-react";
import Link from "next/link";
import { startTransition, useState, ViewTransition } from "react";
import { irAPestana } from "@/components/pacientes/acciones-paciente";
import { Button } from "@/components/ui/button";

export type ImagenFicha = { id: string; src: string; alt: string; rotulo?: string; visor?: string };

const BOTON = "pointer-coarse:size-11 text-white hover:bg-white/15 hover:text-white";

/** Imagen protagonista de la ficha, con la barra flotante para recorrer las demás. */
export function ImagenEstudio({ imagenes, superficie }: { imagenes: ImagenFicha[]; superficie?: string }) {
  const [indice, setIndice] = useState(0);
  const [fallidas, setFallidas] = useState<string[]>([]);
  const im = imagenes[indice];
  const rota = !im || fallidas.includes(im.id);
  const ir = (paso: number) => startTransition(() => setIndice((i) => (i + paso + imagenes.length) % imagenes.length));
  const fallo = (id: string) => setFallidas((f) => (f.includes(id) ? f : [...f, id]));
  return (
    <section aria-label="Imagen del paciente" className="space-y-2">
      {im && <p className="sr-only" aria-live="polite">Imagen {indice + 1} de {imagenes.length}</p>}
      <div className={`relative isolate w-full overflow-hidden rounded-3xl shadow-md ${im ? "aspect-[16/10]" : "aspect-[16/7]"} ${rota ? "bg-linear-to-br from-[oklch(0.33_0.08_274)] to-[oklch(0.2_0.04_250)]" : "bg-black"}`}>
        <ViewTransition key={im?.id ?? "vacio"} default="none" enter="vt-fundido" exit="vt-fundido">
          {rota ? (
            <div className="flex size-full flex-col items-center justify-center gap-2 rounded-[inherit] text-white/85">
              <ImageIcon className="size-8" aria-hidden />
              <p className="text-sm">{im ? "No se pudo cargar la vista previa" : "Sin imágenes todavía"}</p>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- ruta autenticada
            <img
              src={im.src} alt={im.alt} loading="lazy" className="size-full rounded-[inherit] object-contain"
              onError={() => fallo(im.id)}
              // Un fallo previo a la hidratación no dispara onError.
              ref={(el) => { if (el?.getAttribute("src") && el.complete && el.naturalWidth === 0) fallo(im.id); }}
            />
          )}
        </ViewTransition>
        {!rota && im.rotulo && <p className="vidrio-oscuro absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-medium">{im.rotulo}</p>}
        {im && (
          <div className="vidrio-oscuro absolute right-2 bottom-2 flex items-center gap-1 rounded-full p-1">
            <div className="dock-lupa flex items-center gap-1">
              {imagenes.length > 1 && <>
                <Button type="button" size="icon" variant="ghost" className={BOTON} aria-label="Imagen anterior" onClick={() => ir(-1)}><ChevronLeft /></Button>
                <Button type="button" size="icon" variant="ghost" className={BOTON} aria-label="Imagen siguiente" onClick={() => ir(1)}><ChevronRight /></Button>
              </>}
              {superficie && <Button asChild size="icon" variant="ghost" className={BOTON}><Link href={superficie} aria-label="Ver escaneo facial"><Box /></Link></Button>}
              <Button type="button" size="icon" variant="ghost" className={BOTON} aria-label="Ver todas las imágenes" onClick={() => irAPestana("estudios")}><LayoutGrid /></Button>
            </div>
            {/* El visor se ofrece aunque la vista previa falle. */}
            {im.visor && <>
              <span aria-hidden className="h-5 w-px bg-white/25" />
              <Button asChild variant="ghost" className="pointer-coarse:h-11 rounded-full text-white hover:bg-white/15 hover:text-white">
                <a href={im.visor} target="_blank" rel="noopener noreferrer"><Eye /> Abrir visor<span className="sr-only"> de esta imagen (pestaña nueva)</span></a>
              </Button>
            </>}
          </div>
        )}
      </div>
    </section>
  );
}

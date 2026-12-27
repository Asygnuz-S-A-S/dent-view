import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Encabezado de página: título, descripción y acciones primarias (a la derecha; apiladas debajo en móvil). */
export function EncabezadoPagina({ titulo, descripcion, insignia, acciones, portada, children }: {
  titulo: ReactNode;
  descripcion?: ReactNode;
  /** Estado junto al título (p. ej. un Badge). */
  insignia?: ReactNode;
  acciones?: ReactNode;
  /** Tarjeta irisada (portada de Inicio). */
  portada?: boolean;
  /** Líneas extra bajo la descripción. */
  children?: ReactNode;
}) {
  return (
    // Las acciones bajan a su propia fila cuando no caben junto al título (móvil o muchos botones).
    <header className={cn("flex flex-wrap items-start justify-between gap-x-6 gap-y-4", portada && "irisado items-end rounded-3xl p-5 shadow-sm sm:p-8 sm:pt-14")}>
      <div className="min-w-0 flex-[1_1_20rem] space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className={cn("text-2xl leading-tight font-semibold tracking-tight text-balance md:text-3xl", portada && "text-3xl md:text-5xl")}>{titulo}</h1>
          {insignia}
        </div>
        {descripcion && <p className={cn("max-w-prose text-sm text-pretty text-muted-foreground", portada && "text-base text-foreground/80")}>{descripcion}</p>}
        {children}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </header>
  );
}

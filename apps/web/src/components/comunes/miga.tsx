"use client";

import { ChevronRight } from "lucide-react";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const sinSuscripcion = () => () => {};
const hueco = () => document.getElementById("miga");

/** Pone el nombre de la página actual al final de la ruta del encabezado (hueco #miga de RutaNavegacion). */
export function Miga({ children }: { children: React.ReactNode }) {
  const destino = useSyncExternalStore(sinSuscripcion, hueco, () => null);
  return destino
    ? createPortal(
        <>
          <ChevronRight className="size-3.5 shrink-0" aria-hidden />
          <span aria-current="page" className="truncate font-medium text-foreground">{children}</span>
        </>,
        destino,
      )
    : null;
}

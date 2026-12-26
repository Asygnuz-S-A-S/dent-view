"use client";

import type { ComponentProps, MouseEvent } from "react";
import { TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const CONTROLES = "a, button, input, select, textarea, label, summary, [role=menuitem]";

/**
 * TableRow que abre al tocarla el <Link data-enlace-fila> que lleva dentro. El enlace real sigue siendo
 * el acceso por teclado, clic derecho y lector de pantalla: por eso la fila no lleva role ni tabIndex.
 */
export function FilaEnlace({ className, onClick, ...props }: ComponentProps<typeof TableRow>) {
  const abrir = (e: MouseEvent<HTMLTableRowElement>) => {
    onClick?.(e);
    const objetivo = e.target as Element;
    // Menús y diálogos de Radix burbujean por React aunque estén en un portal, fuera de la fila.
    if (!e.currentTarget.contains(objetivo)) return;
    if (e.defaultPrevented || e.altKey || objetivo.closest(CONTROLES) || window.getSelection()?.toString()) return;
    const enlace = e.currentTarget.querySelector<HTMLAnchorElement>("a[data-enlace-fila]");
    if (!enlace) return;
    // Un clic sintético con modificadores no abre pestaña en todos los navegadores.
    if (e.ctrlKey || e.metaKey || e.shiftKey) window.open(enlace.href, "_blank", "noopener");
    else enlace.click();
  };
  return <TableRow {...props} className={cn("cursor-pointer", className)} onClick={abrir} />;
}

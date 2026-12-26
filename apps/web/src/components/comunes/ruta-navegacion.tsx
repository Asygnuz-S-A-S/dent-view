"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { rutaDe } from "@/lib/menu-perfil";
import type { TipoCentro } from "@/lib/tipo-centro";

/** Ruta del encabezado: «Grupo › Sección»; en las subpáginas, «Sección › nombre» (el nombre lo pone <Miga>). */
export function RutaNavegacion({ tipo }: { tipo: TipoCentro | null }) {
  const ruta = rutaDe(usePathname(), tipo);
  return (
    <Breadcrumb aria-label="Ruta" className="hidden min-w-0 overflow-hidden md:block">
      <BreadcrumbList className="flex-nowrap">
        {ruta?.exacta && (
          <>
            <BreadcrumbItem>{ruta.grupo}</BreadcrumbItem>
            <BreadcrumbSeparator />
            {/* Texto, no BreadcrumbPage: ese lleva role="link". */}
            <BreadcrumbItem aria-current="page" className="min-w-0 truncate font-medium text-foreground">{ruta.label}</BreadcrumbItem>
          </>
        )}
        {ruta && !ruta.exacta && (
          <BreadcrumbItem>
            <BreadcrumbLink asChild><Link href={ruta.href}>{ruta.label}</Link></BreadcrumbLink>
          </BreadcrumbItem>
        )}
        {/* Siempre en el DOM: <Miga> lo busca por id. */}
        <li id="miga" className="inline-flex min-w-0 items-center gap-1.5 empty:hidden" />
      </BreadcrumbList>
    </Breadcrumb>
  );
}

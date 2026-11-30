"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const PESTANAS = [
  { href: "/plataforma", etiqueta: "Resumen", exacta: true },
  { href: "/plataforma/centros", etiqueta: "Centros" },
  { href: "/plataforma/superadmins", etiqueta: "Superadmins" },
  { href: "/plataforma/solicitudes", etiqueta: "Solicitudes de demo" },
  { href: "/plataforma/auditoria", etiqueta: "Auditoría" },
] as const;

/** Navegación interna de la consola: control segmentado por ruta (en móvil se parte en varias filas, sin scroll horizontal). */
export function NavPlataforma() {
  const ruta = usePathname();
  return (
    <nav aria-label="Secciones de la plataforma" className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">
      {PESTANAS.map((p) => {
        const activa = "exacta" in p ? ruta === p.href : ruta === p.href || ruta.startsWith(`${p.href}/`);
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={activa ? "page" : undefined}
            className={cn(
              "flex min-h-11 flex-[1_1_auto] items-center justify-center rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring md:min-h-9",
              activa ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {p.etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}

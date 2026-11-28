import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

export type Acceso = { href: string; label: string; icon: LucideIcon };

/** Lista inset de accesos directos. Quien llama ya los filtró con `puedeAbrir`: aquí no se decide permiso. */
export function Accesos({ titulo, accesos }: { titulo: string; accesos: Acceso[] }) {
  if (!accesos.length) return null;
  return (
    <section aria-label={titulo} className="rounded-2xl bg-card p-2 shadow-xs">
      <h2 className="px-3 pt-2 pb-1 text-sm font-medium text-muted-foreground">{titulo}</h2>
      <ul className="divide-y">
        {accesos.map(({ href, label, icon: Icono }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none">
              <Icono className="size-4 text-muted-foreground" aria-hidden />
              <span className="flex-1">{label}</span>
              <ChevronRight className="size-4 text-muted-foreground/60" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

import Link from "next/link";
import { Logo } from "@/components/marca/logo";

const enlace = "inline-flex min-h-11 items-center hover:underline";

export function PiePublico() {
  return (
    <footer className="border-t bg-muted/40">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 md:flex-row md:items-center md:justify-between">
        <div className="grid gap-2">
          <Logo className="h-7" />
          <p className="text-sm text-muted-foreground">Del pedido al resultado, sin papel.</p>
        </div>
        <nav aria-label="Pie" className="flex flex-wrap gap-x-6 text-sm">
          <Link href="/privacidad" className={enlace}>Privacidad</Link>
          <Link href="/demo" className={enlace}>Solicita una demo</Link>
          <Link href="/ingresar" className={enlace}>Ingresar</Link>
        </nav>
      </div>
    </footer>
  );
}

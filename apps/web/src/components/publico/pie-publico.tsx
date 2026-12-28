import Link from "next/link";
import { Logo } from "@/components/marca/logo";
import { contenedor } from "@/components/publico/bloques";
import { rutaSolucion, SOLUCIONES } from "@/lib/soluciones";

const enlace = "inline-flex min-h-11 items-center hover:underline";

export function PiePublico() {
  return (
    <footer className="border-t bg-card">
      <div className={`${contenedor} grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]`}>
        <div>
          <Logo className="h-7" />
          <p className="mt-4 max-w-xs text-pretty text-muted-foreground">Software en la nube para radiología oral, odontología y laboratorios dentales. Del pedido al resultado, sin papel.</p>
        </div>
        <nav aria-label="Soluciones">
          <p className="font-semibold">Soluciones</p>
          <ul className="mt-2 text-sm">{SOLUCIONES.map((s) => <li key={s.slug}><Link href={rutaSolucion(s)} className={enlace}>{s.nombre}</Link></li>)}</ul>
        </nav>
        <nav aria-label="Pie">
          <p className="font-semibold">Mesial Hub</p>
          <ul className="mt-2 text-sm">
            <li><Link href="/demo" className={enlace}>Solicita una demo</Link></li>
            <li><Link href="/ingresar" className={enlace}>Ingresar</Link></li>
            <li><Link href="/privacidad" className={enlace}>Privacidad</Link></li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}

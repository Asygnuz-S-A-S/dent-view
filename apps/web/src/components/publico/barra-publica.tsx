import Link from "next/link";
import { AccionesSesion } from "@/components/publico/acciones-sesion";

const anclas = [["Para quién", "/#para-quien"], ["Módulos", "/#modulos"], ["Seguridad", "/#seguridad"], ["Preguntas", "/#preguntas"]] as const;
const ancla = "inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white";

/**
 * Barra de vidrio oscuro de una sola fila (56 px) fija; el contenido de la página sube por debajo (-mb-14), así deja ver el halo de la portada.
 * Debajo, un desvanecido en vez de línea dura. Logo blanco del kit; por debajo de 400 px solo el símbolo.
 * Las anclas van en la barra desde md; en móvil, en una fila propia NO fija (NavAnclasMovil) dentro de la portada.
 */
export function BarraPublica() {
  return (
      <header className="vidrio-oscuro sticky top-0 z-40 -mb-14 h-14 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-5 after:bg-gradient-to-b after:from-marca-tinta/35 after:to-transparent">
        <div className="mx-auto flex h-full max-w-6xl items-center gap-2 px-4 md:gap-6">
          <Link href="/" aria-label="Mesial Hub, inicio" className="flex min-h-11 min-w-11 items-center justify-center min-[400px]:justify-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/mesial-hub-simbolo-blanco-coral.svg" alt="" width={256} height={256} className="size-8 min-[400px]:hidden" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/mesial-hub-horizontal-blanco.svg" alt="" width={631} height={100} className="hidden h-7 w-auto min-[400px]:block" />
          </Link>
          <nav aria-label="Secciones" className="hidden flex-1 gap-1 lg:flex">
            {anclas.map(([t, h]) => <a key={h} href={h} className={ancla}>{t}</a>)}
          </nav>
          <div className="ml-auto flex items-center gap-1"><AccionesSesion /></div>
        </div>
      </header>
  );
}

export function NavAnclasMovil() {
  return (
    <nav aria-label="Secciones (móvil)" className="lg:hidden">
      <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3">
        {anclas.map(([t, h]) => <a key={h} href={h} className={ancla}>{t}</a>)}
      </div>
    </nav>
  );
}

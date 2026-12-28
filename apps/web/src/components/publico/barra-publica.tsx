import Link from "next/link";
import { AccionesSesion } from "@/components/publico/acciones-sesion";

const anclas = [["Para quién", "/#para-quien"], ["Módulos", "/#modulos"], ["Seguridad", "/#seguridad"], ["Preguntas", "/#preguntas"]] as const;
const ancla = "inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm lg:px-4 font-medium text-white/85 transition-colors hover:bg-white/12 hover:text-white";

/**
 * Barra flotante de vidrio oscuro (56 px) que acompaña al bajar; no ocupa sitio (-mb-14), así la portada llega hasta arriba.
 * Logo blanco del kit; por debajo de 400 px solo el símbolo. Las anclas van en la barra desde lg; antes, en una fila propia NO fija (NavAnclasMovil).
 */
export function BarraPublica() {
  return (
    <header className="vidrio-oscuro barra-publica sticky top-3 z-40 mx-auto -mb-14 grid h-14 w-[calc(100%-1.5rem)] max-w-[74rem] grid-cols-[auto_1fr] items-center gap-2 rounded-full pr-1.5 pl-4 shadow-lg ring-1 ring-white/15 sm:w-[calc(100%-3rem)] sm:pl-6 lg:grid-cols-[1fr_auto_1fr]">
      <Link href="/" aria-label="Mesial Hub, inicio" className="flex min-h-11 min-w-11 items-center justify-center justify-self-start rounded-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/mesial-hub-simbolo-blanco-coral.svg" alt="" width={256} height={256} className="size-8 min-[400px]:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/mesial-hub-horizontal-blanco.svg" alt="" width={631} height={100} className="hidden h-6 w-auto min-[400px]:block" />
      </Link>
      <nav aria-label="Secciones" className="hidden gap-1 lg:flex">
        {anclas.map(([t, h]) => <a key={h} href={h} className={ancla}>{t}</a>)}
      </nav>
      <div className="flex items-center gap-1 justify-self-end"><AccionesSesion /></div>
    </header>
  );
}

export function NavAnclasMovil() {
  return (
    <nav aria-label="Secciones (móvil)" className="lg:hidden">
      <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 sm:px-7 lg:px-16">
        {anclas.map(([t, h]) => <a key={h} href={h} className={ancla}>{t}</a>)}
      </div>
    </nav>
  );
}

import { cn } from "@/lib/utils";

type Props = { id: string; alt: string; ancho: number; alto: number; forma: "movil" | "escritorio"; sizes: string; alPliegue?: boolean; className?: string };

// Dos anchos por captura (scripts/marca/capturas.ts): archivo chico y grande; el navegador elige con srcset + sizes.
const ANCHOS = { escritorio: [640, 960], movil: [240, 480] } as const;

/** Captura real de la demo (AVIF con WebP de respaldo) dentro de un marco de laptop o teléfono hecho con CSS. ancho/alto = tamaño del archivo grande (solo proporción). */
export function MarcoDispositivo({ id, alt, ancho, alto, forma, sizes, alPliegue, className }: Props) {
  const [chico, grande] = ANCHOS[forma];
  const set = (ext: string) => `/marca/capturas/${id}-${chico}.${ext} ${chico}w, /marca/capturas/${id}-${grande}.${ext} ${grande}w`;
  const imagen = (
    <picture>
      <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
      <img
        src={`/marca/capturas/${id}-${grande}.webp`}
        srcSet={set("webp")}
        sizes={sizes}
        width={ancho}
        height={alto}
        alt={alt}
        {...(alPliegue ? {} : { loading: "lazy" as const, decoding: "async" as const })}
        className="block h-auto w-full"
      />
    </picture>
  );
  if (forma === "movil")
    return (
      <figure className={cn("relative mx-auto w-full max-w-[15rem] rounded-[2rem] bg-marca-tinta p-2 shadow-2xl ring-1 ring-white/25 before:absolute before:left-1/2 before:top-3 before:z-10 before:h-1.5 before:w-14 before:-translate-x-1/2 before:rounded-full before:bg-black/70", className)}>
        <div className="overflow-hidden rounded-[1.5rem] bg-black">{imagen}</div>
      </figure>
    );
  return (
    <figure className={cn("w-full", className)}>
      <div className="rounded-t-2xl bg-marca-tinta p-2 pb-1.5 shadow-2xl ring-1 ring-white/20">
        <div className="overflow-hidden rounded-lg bg-black">{imagen}</div>
      </div>
      <div aria-hidden className="mx-auto h-2.5 w-[106%] -translate-x-[2.8%] rounded-b-2xl bg-gradient-to-b from-zinc-300 to-zinc-400 shadow-lg dark:from-zinc-600 dark:to-zinc-700" />
    </figure>
  );
}

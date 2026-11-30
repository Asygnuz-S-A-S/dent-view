import { Logo } from "@/components/marca/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const capturas = [
  { id: "agenda", alt: "Agenda del día de un centro de demostración con citas en varias salas", pos: "right-0 top-0 w-[22rem]" },
  { id: "visor", alt: "Visor con un corte de tomografía CBCT sintética de la demo, con la arcada dental", pos: "left-0 top-[8.5rem] w-[20rem] [animation-delay:-3s]" },
];

/** Panel de marca: franja en móvil, banda en tablet y key visual en columna (frase arriba, capturas debajo) desde 1024 px. */
function PanelMarca() {
  return (
    <aside className="dark relative overflow-hidden bg-marca-tinta text-white [background-image:radial-gradient(40rem_26rem_at_90%_0,color-mix(in_oklch,var(--marca-coral)_18%,transparent),transparent_70%)]">
      {/* Símbolo grande: arcada del kit al 35 % y punto coral a opacidad plena encima, entero dentro del panel, abajo a la derecha, sin tocar las capturas. */}
      <div aria-hidden data-simbolo-grande className="pointer-events-none absolute bottom-10 right-10 hidden size-40 lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/mesial-hub-simbolo-blanco-coral.svg" alt="" width={256} height={256} draggable={false} className="size-full opacity-35" />
        <span className="absolute left-1/2 top-[62.5%] size-[15.625%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-marca-coral" />
      </div>
      <div className="relative flex items-center gap-3 px-4 py-4 md:flex-col md:items-start md:justify-start md:gap-4 md:px-10 md:py-10 md:pt-16 lg:min-h-svh lg:justify-center lg:gap-10 lg:p-12">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/mesial-hub-simbolo-blanco-coral.svg" alt="" width={256} height={256} draggable={false} className="size-10 shrink-0 md:size-20 lg:hidden" />
        <p className="text-base font-semibold leading-snug text-white md:text-2xl lg:max-w-md lg:text-4xl">
          Del pedido al resultado, sin papel.
          <span aria-hidden className="ml-2 inline-block size-2.5 rounded-full bg-marca-coral align-middle" />
        </p>
        <div className="relative hidden h-[22rem] w-full max-w-md lg:block">
          {capturas.map((c) => (
            <figure key={c.id} className={`vidrio absolute rounded-2xl p-2 shadow-2xl motion-safe:animate-[flotar_9s_ease-in-out_infinite] ${c.pos}`}>
              <picture>
                <source type="image/avif" srcSet={`/marca/capturas/${c.id}-640.avif 640w, /marca/capturas/${c.id}-960.avif 960w`} sizes="22rem" />
                <img src={`/marca/capturas/${c.id}-960.webp`} srcSet={`/marca/capturas/${c.id}-640.webp 640w, /marca/capturas/${c.id}-960.webp 960w`} sizes="22rem" width={960} height={600} loading="lazy" decoding="async" alt={c.alt} className="aspect-[960/600] h-auto w-full rounded-xl" />
              </picture>
            </figure>
          ))}
        </div>
      </div>
    </aside>
  );
}

/** Marco común de las pantallas de acceso (ingresar, código MFA, recuperar contraseña): panel de marca + tarjeta de vidrio. Todos los controles miden >= 44 px. */
export function MarcoAcceso({ titulo, descripcion, children }: { titulo: string; descripcion: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-svh grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <PanelMarca />
      <section className="fondo-marca flex flex-col items-center justify-start gap-5 bg-muted px-4 pb-10 pt-5 md:justify-center lg:justify-center lg:p-10">
        <Logo className="h-8" />
        <Card className="vidrio-grueso w-full max-w-sm shadow-xl motion-safe:animate-[entrar_.4s_ease-out_both]">
          <CardHeader>
            <CardTitle role="heading" aria-level={1}>{titulo}</CardTitle>
            <CardDescription>{descripcion}</CardDescription>
          </CardHeader>
          <CardContent className="[&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:justify-center [&_button]:min-h-11 [&_input]:h-11">{children}</CardContent>
        </Card>
      </section>
    </main>
  );
}

"use client";

import { MarcoDispositivo } from "@/components/publico/marco-dispositivo";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BENEFICIOS } from "@/lib/solicitud-demo-campos";

/** Cambia captura y texto por tipo de centro; preselecciona el tipo mientras el visitante no haya elegido uno a mano. */
export function BeneficiosTipo() {
  function elegir(id: string) {
    const tipo = BENEFICIOS.find((b) => b.id === id)?.tipo;
    const sel = document.getElementById("tipoCentro") as HTMLSelectElement | null;
    if (tipo && sel && (!sel.value || sel.dataset.auto)) { sel.value = tipo; sel.dataset.auto = "1"; }
  }
  return (
    <Tabs defaultValue={BENEFICIOS[0]!.id} onValueChange={elegir} className="gap-4">
      <TabsList aria-label="Beneficios por tipo de centro" className="h-auto w-full flex-wrap justify-start gap-1 overflow-visible [&>span[aria-hidden]]:bg-white/15 bg-transparent p-0 shadow-none group-data-horizontal/tabs:h-auto">
        {BENEFICIOS.map((b) => (
          <TabsTrigger key={b.id} value={b.id} className="h-11 flex-none px-4 text-white/80 data-[state=active]:bg-white/15! data-[state=active]:text-white!">{b.pestana}</TabsTrigger>
        ))}
      </TabsList>
      {BENEFICIOS.map((b) => (
        <TabsContent key={b.id} value={b.id} className="grid gap-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{b.titulo}</h2>
            <p className="mt-2 max-w-md text-white/80">{b.texto}</p>
          </div>
          <div className={b.movil ? undefined : "px-[3%]"}>
          <MarcoDispositivo alPliegue={b.id === BENEFICIOS[0]!.id} id={b.captura} forma={b.movil ? "movil" : "escritorio"} ancho={b.movil ? 480 : 960} alto={b.movil ? 1040 : 600} sizes={b.movil ? "240px" : "(min-width: 1024px) 560px, 90vw"} alt={`Mesial Hub en un centro de demostración: ${b.pestana.toLowerCase()}`} />
          </div>
          <ul className="hidden gap-2 text-sm text-white/80 lg:grid">
            {["Datos de ejemplo, nunca de pacientes reales", "Sin instalar nada: funciona en el navegador", "Te acompañamos en la puesta en marcha"].map((t) => (
              <li key={t} className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full bg-marca-coral" />{t}</li>
            ))}
          </ul>
        </TabsContent>
      ))}
    </Tabs>
  );
}

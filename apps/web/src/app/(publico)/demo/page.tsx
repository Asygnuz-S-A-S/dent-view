import type { Metadata } from "next";
import { BeneficiosTipo } from "@/components/publico/beneficios-tipo";
import { FormularioDemo } from "@/components/publico/formulario-demo";

export const metadata: Metadata = {
  title: "Solicita una demo del software odontológico",
  description: "Te mostramos Mesial Hub con datos de ejemplo y definimos los siguientes pasos para tu centro.",
  alternates: { canonical: "/demo" },
  robots: { index: true, follow: true },
};

export default function Demo() {
  return (
    <div className="bg-[radial-gradient(ellipse_at_top_right,color-mix(in_oklch,var(--marca-coral)_35%,transparent),transparent_60%)] bg-marca-tinta text-white">
      <div className="mx-auto max-w-7xl px-5 sm:px-10 lg:px-16 pb-16 pt-28 md:pb-24 md:pt-36">
        <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-5xl">Habla con nosotros</h1>
        <p className="mt-4 max-w-xl text-lg text-white/80">Te mostramos Mesial Hub con datos de ejemplo y definimos contigo los siguientes pasos para tu centro.</p>
        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.1fr_1fr]">
          <BeneficiosTipo />
          <div className="vidrio-grueso rounded-2xl border border-white/20 p-5 text-foreground shadow-2xl md:p-6">
            <FormularioDemo />
          </div>
        </div>
      </div>
    </div>
  );
}

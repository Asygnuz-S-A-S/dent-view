"use client";

import { LoaderCircle } from "lucide-react";
import { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";

/** Indicador de carga; va DENTRO de un <Link>. Ocupa siempre su hueco (no mueve nada) y solo se ve si la navegación pasa de 150 ms. */
export function PendienteEnlace({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span className={cn("pointer-events-none inline-flex size-4 shrink-0 items-center justify-center", className)}>
      {pending && <LoaderCircle className="size-4 animate-[spin_1s_linear_infinite,aparecer_0s_150ms_forwards] opacity-0" aria-hidden />}
      <span role="status" className="sr-only">{pending ? "Cargando" : ""}</span>
    </span>
  );
}

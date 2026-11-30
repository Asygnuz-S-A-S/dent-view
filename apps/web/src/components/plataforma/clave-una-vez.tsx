"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Clave temporal: se muestra una sola vez (el servidor no la guarda en claro) y se puede copiar. */
export function ClaveUnaVez({ correo, clave }: { correo?: string; clave: string }) {
  const [copiada, setCopiada] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(clave);
      setCopiada(true);
      toast.success("Clave copiada");
    } catch {
      toast.error("No se pudo copiar; selecciónala y cópiala a mano");
    }
  }
  return (
    <div className="space-y-3 text-sm">
      {correo && <p>Cuenta: <strong className="break-all">{correo}</strong></p>}
      <div className="flex flex-wrap items-center gap-2">
        <code data-testid="clave-temporal" className="min-w-0 break-all rounded bg-muted px-2 py-2 font-mono text-base select-all">{clave}</code>
        <Button type="button" variant="outline" size="sm" onClick={copiar}>{copiada ? <Check /> : <Copy />} {copiada ? "Copiada" : "Copiar"}</Button>
      </div>
      <p role="note" className="text-muted-foreground">Solo se muestra ahora; no se puede recuperar. La persona deberá cambiarla en su primer ingreso.</p>
    </div>
  );
}

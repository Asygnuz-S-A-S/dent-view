"use client";

import { FileJson } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Descarga el RDA (FHIR R4) de una evolución firmada; si falta algo, dice qué. */
export function ExportarRda({ evolucionId, folio }: { evolucionId: string; folio: number }) {
  const [cargando, setCargando] = useState(false);
  async function exportar() {
    if (cargando) return;
    setCargando(true);
    try {
      const r = await fetch(`/api/rda/${evolucionId}`);
      if (r.ok) {
        const url = URL.createObjectURL(await r.blob());
        const a = Object.assign(document.createElement("a"), { href: url, download: `rda-folio-${folio}.json` });
        a.click();
        URL.revokeObjectURL(url);
        toast.success("RDA exportado");
      } else {
        const j = (await r.json().catch(() => null)) as { faltan?: string[] } | null;
        toast.error(j?.faltan?.length ? `No se puede exportar: falta ${j.faltan.join(", ")}` : "No se pudo exportar el RDA");
      }
    } catch {
      toast.error("No se pudo exportar el RDA");
    } finally {
      setCargando(false);
    }
  }
  return (
    <Button type="button" size="sm" variant="outline" onClick={exportar} aria-disabled={cargando} className="text-foreground">
      <FileJson aria-hidden /> Exportar RDA (FHIR)
    </Button>
  );
}

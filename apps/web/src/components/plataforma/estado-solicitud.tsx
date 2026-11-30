"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cambiarEstadoSolicitud } from "@/app/(app)/plataforma/actions";
import { Button } from "@/components/ui/button";

const ESTADOS = [["NUEVA", "Nueva"], ["CONTACTADA", "Contactada"], ["DESCARTADA", "Descartada"]] as const;

export function EstadoSolicitud({ id, centro, actual }: { id: string; centro: string; actual: string }) {
  const router = useRouter();
  const [estado, setEstado] = useState(actual);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label={`Estado de la solicitud de ${centro}`} value={estado} onChange={(e) => setEstado(e.target.value)} className="h-11 rounded-lg max-xl:w-full border border-input bg-background px-2 text-sm xl:h-8">
        {ESTADOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      <Button size="sm" variant="outline" className="max-xl:h-11 max-xl:w-full" disabled={pendiente || estado === actual} onClick={() => empezar(async () => {
        const r = await cambiarEstadoSolicitud(id, estado);
        if (r.ok) { setError(""); router.refresh(); } else setError(r.error);
      })}>Guardar</Button>
      {error && <p role="alert" className="w-full text-xs text-destructive">{error}</p>}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cerrarLiquidacion, guardarSeguimientoLiquidacion } from "@/app/(app)/convenios/beneficios/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const SIN = "__sin";

export function CerrarLiquidacionBoton({ id, mes }: { id: string; mes: string }) {
  const [pendiente, iniciar] = useTransition();
  return (
    <Button size="sm" disabled={pendiente} className="max-md:h-11" aria-label={`Cerrar mes ${mes}`}
      onClick={() => iniciar(async () => { const r = await cerrarLiquidacion(id); if (r.error) toast.error(r.error); else toast.success(`Liquidación ${mes} cerrada`); })}>
      {pendiente ? "Cerrando…" : "Cerrar mes"}
    </Button>
  );
}

/** Notas y responsable de una liquidación. */
export function SeguimientoLiquidacion({ id, mes, responsableId, notas, responsables }: { id: string; mes: string; responsableId: string | null; notas: string | null; responsables: { id: string; nombre: string }[] }) {
  const [resp, setResp] = useState(responsableId ?? SIN);
  const [txt, setTxt] = useState(notas ?? "");
  const [pendiente, iniciar] = useTransition();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor={`resp-${id}`} className="text-xs">Responsable ({mes})</Label>
          <Select value={resp} onValueChange={setResp}>
            <SelectTrigger id={`resp-${id}`} className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={SIN}>Sin responsable</SelectItem>{responsables.map((r) => <SelectItem key={r.id} value={r.id}>{r.nombre}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <Label htmlFor={`notas-${id}`} className="sr-only">Notas de la liquidación {mes}</Label>
      <Textarea id={`notas-${id}`} rows={2} maxLength={2000} placeholder="Notas de seguimiento" value={txt} onChange={(e) => setTxt(e.target.value)} />
      <Button size="sm" variant="outline" disabled={pendiente} className="max-md:h-11" aria-label={`Guardar seguimiento ${mes}`}
        onClick={() => iniciar(async () => { const r = await guardarSeguimientoLiquidacion(id, { responsableId: resp === SIN ? "" : resp, notas: txt }); if (r.error) toast.error(r.error); else toast.success("Seguimiento guardado"); })}>
        Guardar seguimiento
      </Button>
    </div>
  );
}

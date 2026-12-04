"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { aplicarSaldoConvenioACuenta } from "@/app/(app)/facturacion/actions";
import { Button } from "@/components/ui/button";

export function AplicarSaldoConvenioBoton({ facturaId }: { facturaId: string }) {
  const [pendiente, iniciar] = useTransition();
  return (
    <Button size="sm" disabled={pendiente} className="max-md:h-11" onClick={() => iniciar(async () => { const r = await aplicarSaldoConvenioACuenta(facturaId); if (r.error) toast.error(r.error); else toast.success("Saldo de convenio aplicado"); })}>
      {pendiente ? "Aplicando…" : "Aplicar saldo de convenio"}
    </Button>
  );
}

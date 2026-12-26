"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { marcarLlegada } from "@/app/(app)/agenda/actions";
import { Button } from "@/components/ui/button";

export function BotonLlegada({ citaId, paciente }: { citaId: string; paciente: string }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const llego = () =>
    iniciar(async () => {
      const r = await marcarLlegada(citaId);
      if (r.error) return void toast.error(r.error);
      toast.success("Paciente marcado como llegado");
      router.refresh();
    });
  return (
    <Button type="button" size="sm" variant="secondary" disabled={pendiente} onClick={llego} aria-label={`Marcar llegada de ${paciente}`}>
      Marcar llegada
    </Button>
  );
}

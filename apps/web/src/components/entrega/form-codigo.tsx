"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { verificarCodigo } from "@/app/resultados/[token]/actions";
import { CampoCodigo } from "@/components/comunes/campo-codigo";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function FormCodigo({ token }: { token: string }) {
  const router = useRouter();
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await verificarCodigo(token, codigo).catch(() => ({ error: "Sin conexión. Inténtalo de nuevo." }));
          if (r.error) setError(r.error);
          else router.refresh();
        });
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="codigo">Código de acceso</Label>
        <CampoCodigo id="codigo" onCambio={setCodigo} error={!!error} aria-describedby={error ? "codigo-error" : undefined} />
        {error && <p id="codigo-error" role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <Button type="submit" disabled={pendiente || codigo.length !== 6}>Ver resultados</Button>
    </form>
  );
}

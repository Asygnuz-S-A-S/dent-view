"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { ClaveUnaVez } from "@/components/plataforma/clave-una-vez";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Resultado = { ok: true; clave?: string; correo?: string; aviso?: string } | { ok: false; error: string };

/**
 * Botón + diálogo de confirmación para una acción de plataforma. Con `pideMotivo` exige un texto que se pasa a `ejecutar`.
 * Si el servidor devuelve una clave temporal, se muestra en el mismo diálogo (una sola vez).
 */
export function AccionConfirmada({ etiqueta, aria, icono, titulo, descripcion, confirmar, destructiva, pideMotivo, ejecutar, exito = "Listo" }: {
  etiqueta: string; aria: string; icono?: ReactNode; titulo: string; descripcion: ReactNode; confirmar: string; destructiva?: boolean;
  pideMotivo?: string; ejecutar: (motivo: string) => Promise<Resultado>; exito?: string;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [clave, setClave] = useState<{ clave: string; correo?: string } | null>(null);
  const [pendiente, iniciar] = useTransition();

  function cambiar(o: boolean) {
    setAbierto(o);
    if (!o) { setMotivo(""); setError(""); setClave(null); }
  }
  const confirmarAccion = () => iniciar(async () => {
    const r = await ejecutar(motivo);
    if (!r.ok) return void setError(r.error);
    toast.success(r.aviso ?? exito);
    router.refresh();
    if (r.clave) setClave({ clave: r.clave, correo: r.correo });
    else cambiar(false);
  });

  return (
    <Dialog open={abierto} onOpenChange={cambiar}>
      <DialogTrigger asChild>
        <Button size="sm" variant={destructiva ? "destructive" : "outline"} aria-label={aria}>{icono}{etiqueta}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{clave ? "Clave temporal generada" : titulo}</DialogTitle>
          <DialogDescription>{clave ? "Compártela por un canal seguro." : descripcion}</DialogDescription>
        </DialogHeader>
        {clave ? (
          <>
            <ClaveUnaVez {...clave} />
            <DialogFooter><Button className="max-md:h-11" onClick={() => cambiar(false)}>Listo</Button></DialogFooter>
          </>
        ) : (
          <>
            {pideMotivo && (
              <div className="grid gap-2">
                <Label htmlFor="motivo-accion">{pideMotivo}</Label>
                <Input id="motivo-accion" value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} />
              </div>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button className="max-md:h-11" variant={destructiva ? "destructive" : "default"} disabled={pendiente || (!!pideMotivo && motivo.trim().length < 3)} onClick={confirmarAccion}>
                {pendiente ? "Procesando…" : confirmar}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

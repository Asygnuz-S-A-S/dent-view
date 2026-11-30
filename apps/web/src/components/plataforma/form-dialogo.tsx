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
type Campo = { nombre: string; etiqueta: string; tipo?: "text" | "email"; requerido?: boolean; ayuda?: string; inicial?: string };

/** Diálogo con un formulario corto que llama a una acción de plataforma; si devuelve una clave temporal la muestra una sola vez. */
export function FormDialogo({ disparador, icono, titulo, descripcion, campos, enviar, exito, variante = "default" }: {
  disparador: string; icono?: ReactNode; titulo: string; descripcion: string; campos: Campo[];
  enviar: (valores: Record<string, string>) => Promise<Resultado>; exito: string; variante?: "default" | "outline" | "ghost";
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const [clave, setClave] = useState<{ clave: string; correo?: string } | null>(null);
  const [pendiente, iniciar] = useTransition();

  function cambiar(o: boolean) { setAbierto(o); if (!o) { setError(""); setClave(null); } }
  function alEnviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const valores = Object.fromEntries(campos.map((c) => [c.nombre, String(f.get(c.nombre) ?? "")]));
    iniciar(async () => {
      const r = await enviar(valores);
      if (!r.ok) return void setError(r.error);
      toast.success(r.aviso ?? exito);
      router.refresh();
      if (r.clave) setClave({ clave: r.clave, correo: r.correo });
      else cambiar(false);
    });
  }

  return (
    <Dialog open={abierto} onOpenChange={cambiar}>
      <DialogTrigger asChild><Button variant={variante} size="sm" className="max-md:h-11">{icono}{disparador}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{clave ? "Cuenta creada" : titulo}</DialogTitle>
          <DialogDescription>{clave ? "Comparte esta clave temporal por un canal seguro." : descripcion}</DialogDescription>
        </DialogHeader>
        {clave ? (
          <>
            <ClaveUnaVez {...clave} />
            <DialogFooter><Button className="max-md:h-11" onClick={() => cambiar(false)}>Listo</Button></DialogFooter>
          </>
        ) : (
          <form className="grid gap-4" onSubmit={alEnviar}>
            {campos.map((c) => (
              <div key={c.nombre} className="grid gap-2">
                <Label htmlFor={`fd-${c.nombre}`}>{c.etiqueta}</Label>
                <Input id={`fd-${c.nombre}`} name={c.nombre} type={c.tipo ?? "text"} required={c.requerido} defaultValue={c.inicial} />
                {c.ayuda && <p className="text-xs text-muted-foreground">{c.ayuda}</p>}
              </div>
            ))}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter><Button type="submit" className="max-md:h-11" disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar"}</Button></DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { PacienteDialog } from "@/components/pacientes/paciente-dialog";
import { Button } from "@/components/ui/button";

/** «Nuevo paciente»: abre el panel en modo controlado. Sin `children` es un botón de contorno; con ellos toma el aspecto de quien lo usa. */
export function NuevoPaciente({ etiqueta, className, children }: { etiqueta?: string; className?: string; children?: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  // Sin SheetTrigger, Radix no devuelve el foco: se hace cuando los diálogos ya salieron del DOM.
  const devolverFoco = () => {
    const intento = () => {
      if (document.querySelector("[role=dialog], [role=alertdialog]")) requestAnimationFrame(intento);
      else setTimeout(() => boton.current?.focus());
    };
    requestAnimationFrame(intento);
  };
  return (
    <>
      {children ? (
        <button ref={boton} type="button" aria-label={etiqueta} aria-haspopup="dialog" onClick={() => setAbierto(true)} className={className}><UserPlus aria-hidden />{children}</button>
      ) : (
        <Button ref={boton} type="button" variant="outline" aria-haspopup="dialog" onClick={() => setAbierto(true)}><UserPlus /> Nuevo paciente</Button>
      )}
      <PacienteDialog open={abierto} onOpenChange={(o) => { setAbierto(o); if (!o) devolverFoco(); }} />
    </>
  );
}

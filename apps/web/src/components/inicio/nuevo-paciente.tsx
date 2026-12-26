"use client";

import { UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { PacienteDialog } from "@/components/pacientes/paciente-dialog";
import { Button } from "@/components/ui/button";

/** «Nuevo paciente» como acción secundaria: botón de contorno que abre el panel en modo controlado. */
export function NuevoPaciente() {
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
      <Button ref={boton} type="button" variant="outline" aria-haspopup="dialog" onClick={() => setAbierto(true)}><UserPlus /> Nuevo paciente</Button>
      <PacienteDialog open={abierto} onOpenChange={(o) => { setAbierto(o); if (!o) devolverFoco(); }} />
    </>
  );
}

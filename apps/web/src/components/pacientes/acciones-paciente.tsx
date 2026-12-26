"use client";

import { Camera, ClipboardPlus, Eye, ListChecks, MoreHorizontal, Pencil, Send } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ComponentProps } from "react";
import { cambiarPestana } from "@/components/ordenes/pestanas-orden";
import { FotoPaciente } from "@/components/pacientes/foto-paciente";
import { PacienteDialog, type PacienteForm } from "@/components/pacientes/paciente-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** Abre una sección de la ficha desde fuera de la barra (sin <Link>: no repite consultas ni registra otro acceso) y lleva el foco allí. */
export function irAPestana(tab: string) {
  cambiarPestana(tab);
  document.getElementById("secciones")?.focus();
}

export function IrAPestana({ tab, ...props }: { tab: string } & ComponentProps<typeof Button>) {
  return <Button type="button" {...props} onClick={() => irAPestana(tab)} />;
}

// Los paneles controlados no tienen disparador propio: el foco se devuelve cuando ya salieron del DOM.
function devolverFoco(boton: HTMLElement | null) {
  const intento = () => {
    if (document.querySelector("[role=dialog], [role=alertdialog]")) requestAnimationFrame(intento);
    else setTimeout(() => boton?.focus());
  };
  requestAnimationFrame(intento);
}

/** «Completar datos»: abre el mismo panel de edición desde la tarjeta del paciente. */
export function CompletarDatos({ paciente }: { paciente: PacienteForm }) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button ref={boton} type="button" size="sm" variant="outline" aria-haspopup="dialog" onClick={() => setAbierto(true)}><Pencil /> Completar datos</Button>
      <PacienteDialog paciente={paciente} open={abierto} onOpenChange={(o) => { setAbierto(o); if (!o) devolverFoco(boton.current); }} />
    </>
  );
}

export type AccionPrincipal =
  | { tipo: "orden" | "nueva-orden"; href: string }
  | { tipo: "visor"; href: string }
  | { tipo: "evolucion" };

export function AccionesPaciente({ principal, editar, planHref, remitirHref, foto }: {
  principal?: AccionPrincipal;
  editar?: PacienteForm;
  planHref?: string;
  remitirHref?: string;
  foto?: { pacienteId: string; nombre: string; tieneFoto: boolean };
}) {
  const [abierto, setAbierto] = useState<"editar" | "foto" | null>(null);
  const mas = useRef<HTMLButtonElement>(null);
  const cerrar = (o: boolean) => { if (!o) { setAbierto(null); devolverFoco(mas.current); } };
  return (
    <>
      {principal?.tipo === "evolucion" && <IrAPestana tab="evolucion"><ClipboardPlus /> Registrar evolución</IrAPestana>}
      {principal?.tipo === "visor" && <Button asChild><a href={principal.href} target="_blank" rel="noopener noreferrer"><Eye /> Abrir visor<span className="sr-only"> (pestaña nueva)</span></a></Button>}
      {(principal?.tipo === "orden" || principal?.tipo === "nueva-orden") && (
        <Button asChild><Link href={principal.href}><ClipboardPlus /> {principal.tipo === "orden" ? "Crear orden" : "Nueva orden"}</Link></Button>
      )}
      {(editar || planHref || remitirHref || foto) && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button ref={mas} size="icon" variant="ghost" aria-label="Más acciones"><MoreHorizontal /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {editar && <DropdownMenuItem onSelect={() => setAbierto("editar")}><Pencil /> Editar datos</DropdownMenuItem>}
            {planHref && <DropdownMenuItem asChild><Link href={planHref}><ListChecks /> Plan de tratamiento</Link></DropdownMenuItem>}
            {remitirHref && <DropdownMenuItem asChild><Link href={remitirHref}><Send /> Remitir a otro centro</Link></DropdownMenuItem>}
            {foto && <DropdownMenuItem onSelect={() => setAbierto("foto")}><Camera /> Foto del paciente</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {/* Fuera del menú: dentro se desmontarían al cerrarlo. */}
      {editar && <PacienteDialog paciente={editar} open={abierto === "editar"} onOpenChange={cerrar} />}
      {foto && (
        <Dialog open={abierto === "foto"} onOpenChange={cerrar}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Foto del paciente</DialogTitle>
              <DialogDescription>JPG, PNG o WebP de máximo 5 MB.</DialogDescription>
            </DialogHeader>
            <FotoPaciente {...foto} editable />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

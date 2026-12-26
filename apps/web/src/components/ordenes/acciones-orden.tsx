"use client";

import { ArrowRight, Ban, CalendarPlus, Eye, FilePlus, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { crearInformeDeOrden } from "@/app/(app)/informes/actions";
import { cambiarEstadoOrden } from "@/app/(app)/ordenes/actions";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PARTICIPIO_ESTADO_ORDEN, type EstadoOrden } from "@/lib/ordenes";

/** Acción principal (la de estado aquí, las demás como `children`) y «Más» con lo que no es el paso natural. */
export function AccionesOrden({ id, transicion, principal, cancelar, redactar, agendar, informe, children }: {
  id: string; transicion: EstadoOrden | null; principal: boolean; cancelar: boolean; redactar: boolean; agendar: boolean;
  informe: { id: string; version: number } | null; children?: ReactNode;
}) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [confirmar, setConfirmar] = useState(false);
  const cambiar = (nuevo: EstadoOrden) =>
    iniciar(async () => {
      const r = await cambiarEstadoOrden(id, nuevo);
      if (r.error) toast.error(r.error);
      else toast.success(`Orden ${PARTICIPIO_ESTADO_ORDEN[nuevo]}`);
    });
  const informar = () =>
    iniciar(async () => {
      const r = await crearInformeDeOrden(id);
      if (r.error || !r.id) toast.error(r.error ?? "No se pudo crear");
      else router.push(`/informes/${r.id}`);
    });
  const marcar = transicion && `Marcar como ${PARTICIPIO_ESTADO_ORDEN[transicion]}`;
  const enMenu = !principal && !!transicion;

  return (
    <>
      {principal && transicion && <Button disabled={pendiente} onClick={() => cambiar(transicion)}>{marcar} <ArrowRight /></Button>}
      {children}
      {(enMenu || cancelar || redactar || agendar || informe) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" disabled={pendiente} aria-label="Más acciones de la orden"><MoreHorizontal /> Más</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {informe && <DropdownMenuItem asChild className="max-md:min-h-11"><Link href={`/informes/${informe.id}`}><Eye /> Ver informe (versión {informe.version})</Link></DropdownMenuItem>}
            {redactar && <DropdownMenuItem className="max-md:min-h-11" onSelect={informar}><FilePlus /> Redactar informe</DropdownMenuItem>}
            {agendar && <DropdownMenuItem asChild className="max-md:min-h-11"><Link href={`/agenda?orden=${id}`}><CalendarPlus /> Agendar</Link></DropdownMenuItem>}
            {enMenu && <DropdownMenuItem className="max-md:min-h-11" onSelect={() => cambiar(transicion)}><ArrowRight /> {marcar}</DropdownMenuItem>}
            {cancelar && (enMenu || redactar || agendar || informe) && <DropdownMenuSeparator />}
            {cancelar && <DropdownMenuItem variant="destructive" className="max-md:min-h-11" onSelect={() => setConfirmar(true)}><Ban /> Cancelar orden</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cancelar la orden?</AlertDialogTitle>
            <AlertDialogDescription>Esta acción no se puede deshacer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction onClick={() => cambiar("CANCELADA")}>Cancelar orden</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

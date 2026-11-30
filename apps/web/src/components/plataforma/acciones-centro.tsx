"use client";

import { Pause, Pencil, Play, UserPlus } from "lucide-react";
import { agregarAdminCentro, editarNombreCentro, reactivarCentro, suspenderCentro } from "@/app/(app)/plataforma/centros/actions";
import { AccionConfirmada } from "@/components/plataforma/accion-confirmada";
import { FormDialogo } from "@/components/plataforma/form-dialogo";

/** Acciones de gestión de un centro (cambiar tipo y entrar se reutilizan aparte). */
export function AccionesCentro({ organizationId, nombre, suspendido }: { organizationId: string; nombre: string; suspendido: boolean }) {
  return (
    <>
      <FormDialogo
        disparador="Editar nombre" icono={<Pencil />} variante="outline" titulo={`Editar ${nombre}`} descripcion="Cambia el nombre del centro; el slug no cambia."
        campos={[{ nombre: "nombre", etiqueta: "Nombre del centro", requerido: true, inicial: nombre }]}
        enviar={(v) => editarNombreCentro(organizationId, v.nombre!)} exito="Nombre actualizado"
      />
      <FormDialogo
        disparador="Agregar administrador" icono={<UserPlus />} variante="outline" titulo="Agregar administrador" descripcion="Asigna el rol a una cuenta existente por correo o crea una nueva con clave temporal."
        campos={[
          { nombre: "correo", etiqueta: "Correo", tipo: "email", requerido: true },
          { nombre: "nombre", etiqueta: "Nombre (solo si la cuenta es nueva)" },
        ]}
        enviar={(v) => agregarAdminCentro({ organizationId, correo: v.correo!, nombre: v.nombre })} exito="Administrador agregado"
      />
      {suspendido ? (
        <AccionConfirmada
          etiqueta="Reactivar centro" aria={`Reactivar ${nombre}`} icono={<Play />} titulo={`Reactivar ${nombre}`}
          descripcion="Sus miembros y los enlaces de pacientes vuelven a funcionar." confirmar="Reactivar" ejecutar={() => reactivarCentro(organizationId)} exito="Centro reactivado"
        />
      ) : (
        <AccionConfirmada
          etiqueta="Suspender centro" aria={`Suspender ${nombre}`} icono={<Pause />} destructiva titulo={`Suspender ${nombre}`}
          descripcion="Ningún miembro podrá entrar y los enlaces públicos de pacientes dejarán de estar disponibles. Tú sí puedes entrar. No borra datos." confirmar="Suspender"
          pideMotivo="Motivo de la suspensión" ejecutar={(m) => suspenderCentro(organizationId, m)} exito="Centro suspendido"
        />
      )}
    </>
  );
}

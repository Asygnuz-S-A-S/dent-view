"use client";

import { ShieldPlus } from "lucide-react";
import { crearSuperadmin } from "@/app/(app)/plataforma/superadmins/actions";
import { FormDialogo } from "@/components/plataforma/form-dialogo";

export function CrearSuperadmin() {
  return (
    <FormDialogo
      disparador="Nuevo superadmin" icono={<ShieldPlus />} titulo="Nuevo superadmin"
      descripcion="Se crea con una clave temporal que verás una sola vez; en su primer ingreso deberá cambiarla y activar el 2FA."
      campos={[{ nombre: "nombre", etiqueta: "Nombre", requerido: true }, { nombre: "correo", etiqueta: "Correo", tipo: "email", requerido: true }]}
      enviar={(v) => crearSuperadmin({ nombre: v.nombre!, correo: v.correo! })} exito="Superadmin creado"
    />
  );
}

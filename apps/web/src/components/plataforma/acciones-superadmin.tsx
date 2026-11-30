"use client";

import { KeyRound, LogOut, ShieldMinus, ShieldOff } from "lucide-react";
import { cerrarSesionesSuperadmin, claveTemporalSuperadmin, quitarSuperadmin, restablecer2faSuperadmin } from "@/app/(app)/plataforma/superadmins/actions";
import { AccionConfirmada } from "@/components/plataforma/accion-confirmada";

/** Acciones sobre otro superadmin; sobre uno mismo solo se muestra "Quitar rol" (el servidor lo rechaza) y el resto no aparece. */
export function AccionesSuperadmin({ userId, nombre, propio }: { userId: string; nombre: string; propio: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!propio && (
        <>
          <AccionConfirmada
            etiqueta="Restablecer 2FA" aria={`Restablecer 2FA de ${nombre}`} icono={<ShieldOff />} titulo={`Restablecer 2FA de ${nombre}`}
            descripcion="Quita su segundo factor y cierra sus sesiones; deberá enrolarlo de nuevo al ingresar." confirmar="Restablecer 2FA" ejecutar={() => restablecer2faSuperadmin(userId)} exito="2FA restablecido"
          />
          <AccionConfirmada
            etiqueta="Clave temporal" aria={`Generar clave temporal para ${nombre}`} icono={<KeyRound />} titulo={`Nueva clave temporal para ${nombre}`}
            descripcion="Reemplaza su clave, cierra sus sesiones y le exige cambiarla al ingresar." confirmar="Generar clave" ejecutar={() => claveTemporalSuperadmin(userId)}
          />
          <AccionConfirmada
            etiqueta="Cerrar sesiones" aria={`Cerrar todas las sesiones de ${nombre}`} icono={<LogOut />} titulo={`Cerrar sesiones de ${nombre}`}
            descripcion="Cierra todas sus sesiones abiertas; tendrá que ingresar de nuevo." confirmar="Cerrar sesiones" ejecutar={() => cerrarSesionesSuperadmin(userId)} exito="Sesiones cerradas"
          />
        </>
      )}
      <AccionConfirmada
        etiqueta="Quitar rol" aria={`Quitar el rol de superadmin a ${nombre}`} icono={<ShieldMinus />} destructiva titulo={`Quitar el rol de superadmin a ${nombre}`}
        descripcion="Deja de ser superadmin y se cierran sus sesiones. La cuenta se conserva. No puede quedar la plataforma sin superadmins ni quitarte el rol a ti mismo." confirmar="Quitar rol" ejecutar={() => quitarSuperadmin(userId)} exito="Rol quitado"
      />
    </div>
  );
}

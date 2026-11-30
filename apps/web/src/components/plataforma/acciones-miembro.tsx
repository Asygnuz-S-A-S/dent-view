"use client";

import { KeyRound, ShieldOff, UserMinus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cambiarRolMiembro, claveTemporalMiembro, quitarMiembro, restablecer2faMiembro } from "@/app/(app)/plataforma/centros/actions";
import { AccionConfirmada } from "@/components/plataforma/accion-confirmada";
import { Button } from "@/components/ui/button";
import { ETIQUETA_ROL_CENTRO as ETIQUETA_ROL } from "@/lib/plataforma";

const ROLES = ["admin_tenant", "recepcion", "especialista", "doctor_remitente"] as const;

/** Acciones por miembro: rol, 2FA, clave temporal y quitar del centro. */
export function AccionesMiembro({ organizationId, userId, nombre, rol }: { organizationId: string; userId: string; nombre: string; rol: string }) {
  const router = useRouter();
  const [nuevo, setNuevo] = useState(rol);
  const [pendiente, iniciar] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label={`Rol de ${nombre}`} value={nuevo} onChange={(e) => setNuevo(e.target.value)} className="h-11 rounded-lg border border-input bg-background px-2 text-sm md:h-8">
        {ROLES.map((r) => <option key={r} value={r}>{ETIQUETA_ROL[r]}</option>)}
      </select>
      <Button size="sm" variant="outline" disabled={pendiente || nuevo === rol} aria-label={`Guardar rol de ${nombre}`} onClick={() => iniciar(async () => {
        const r = await cambiarRolMiembro(organizationId, userId, nuevo);
        if (!r.ok) { setNuevo(rol); return void toast.error(r.error); }
        toast.success("Rol actualizado");
        router.refresh();
      })}>Guardar rol</Button>
      <AccionConfirmada
        etiqueta="Restablecer 2FA" aria={`Restablecer 2FA de ${nombre}`} icono={<ShieldOff />} titulo={`Restablecer 2FA de ${nombre}`}
        descripcion="Quita su segundo factor y cierra sus sesiones; deberá enrolarlo de nuevo al ingresar." confirmar="Restablecer 2FA" ejecutar={() => restablecer2faMiembro(organizationId, userId)} exito="2FA restablecido"
      />
      <AccionConfirmada
        etiqueta="Clave temporal" aria={`Generar clave temporal para ${nombre}`} icono={<KeyRound />} titulo={`Nueva clave temporal para ${nombre}`}
        descripcion="Reemplaza su clave actual (en todos sus centros), cierra sus sesiones y le exige cambiarla al ingresar." confirmar="Generar clave" ejecutar={() => claveTemporalMiembro(organizationId, userId)}
      />
      <AccionConfirmada
        etiqueta="Quitar" aria={`Quitar a ${nombre} del centro`} icono={<UserMinus />} destructiva titulo={`Quitar a ${nombre} del centro`}
        descripcion="Pierde el acceso al centro. Su cuenta y su historial se conservan. No se permite dejar el centro sin administrador." confirmar="Quitar del centro" ejecutar={() => quitarMiembro(organizationId, userId)} exito="Miembro quitado"
      />
    </div>
  );
}

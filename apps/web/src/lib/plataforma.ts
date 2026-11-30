/** Slug de URL a partir del nombre: minúsculas, sin tildes, guiones. */
export function slugify(nombre: string) {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

// --- Consola de superadmin: reglas puras ---
/** Correo para eventos y auditoría: a***@dominio.com. */
export function enmascararCorreo(correo: string): string {
  const [local = "", dominio = ""] = correo.split("@");
  return `${local.slice(0, 1)}***@${dominio}`;
}

/** Quitar el rol de superadmin: nunca a sí mismo ni dejando la plataforma sin ninguno. */
export function motivoNoQuitarSuperadmin(a: { actorId: string; objetivoId: string; totalSuperadmins: number }): string | null {
  if (a.actorId === a.objetivoId) return "No puedes quitarte tu propio rol de superadmin";
  if (a.totalSuperadmins <= 1) return "La plataforma no puede quedarse sin superadmins";
  return null;
}

/** Acciones que dejarían al superadmin sin acceso (2FA, clave, sesiones) no se hacen sobre uno mismo: para eso está /perfil. */
export function motivoNoSobreSi(actorId: string, objetivoId: string): string | null {
  return actorId === objetivoId ? "No puedes hacerlo sobre tu propia cuenta; usa tu perfil" : null;
}

/** Cambiar el rol o quitar a un miembro: el centro no puede quedarse sin ningún admin_tenant. */
export function motivoNoQuitarAdminCentro(a: { rolActual: string; rolNuevo: string | null; totalAdmins: number }): string | null {
  const dejaDeSerAdmin = a.rolActual === "admin_tenant" && a.rolNuevo !== "admin_tenant";
  return dejaDeSerAdmin && a.totalAdmins <= 1 ? "El centro no puede quedarse sin administrador" : null;
}

/** Un centro suspendido solo lo abre el superadmin (entrando como suplantación o siendo él mismo). */
export function bloqueadoPorSuspension(a: { suspendidoEn: Date | null | undefined; superadmin: boolean; suplantado: boolean }): boolean {
  return !!a.suspendidoEn && !a.superadmin && !a.suplantado;
}

/** Etiquetas de los eventos que muestra la auditoría de plataforma (solo estos tipos entran a ella). */
export const ETIQUETA_EVENTO: Record<string, string> = {
  "plataforma.entrada": "Entrada a un centro",
  "plataforma.centro_creado": "Centro creado",
  "centro.tipo_cambiado": "Cambio de tipo de centro",
  "plataforma.centro_editado": "Centro editado",
  "plataforma.centro_suspendido": "Centro suspendido",
  "plataforma.centro_reactivado": "Centro reactivado",
  "plataforma.admin_agregado": "Administrador agregado",
  "plataforma.miembro_rol_cambiado": "Rol de miembro cambiado",
  "plataforma.miembro_quitado": "Miembro quitado",
  "plataforma.miembro_2fa_restablecido": "2FA de miembro restablecido",
  "plataforma.miembro_clave_temporal": "Clave temporal a miembro",
  "plataforma.superadmin_creado": "Superadmin creado",
  "plataforma.superadmin_quitado": "Superadmin removido",
  "plataforma.superadmin_2fa_restablecido": "2FA de superadmin restablecido",
  "plataforma.superadmin_clave_temporal": "Clave temporal a superadmin",
  "plataforma.superadmin_sesiones_cerradas": "Sesiones de superadmin cerradas",
};

export const ETIQUETA_ROL_CENTRO: Record<string, string> = { admin_tenant: "administrador", recepcion: "recepción", especialista: "especialista", doctor_remitente: "doctor remitente" };

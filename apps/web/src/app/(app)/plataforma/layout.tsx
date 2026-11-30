import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { NavPlataforma } from "@/components/plataforma/nav-plataforma";
import { exigirSuperadmin } from "@/lib/sesion";

export default async function PlataformaLayout({ children }: { children: React.ReactNode }) {
  await exigirSuperadmin();
  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Plataforma" descripcion="Consola de superadmin de Mesial Hub." />
      <NavPlataforma />
      {children}
    </div>
  );
}

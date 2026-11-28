import Link from "next/link";
import { ObligacionSheet, type ObligacionForm } from "@/components/cumplimiento/obligacion-sheet";
import { EstadoCumplimientoBadge } from "@/components/cumplimiento/estado-cumplimiento";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { Button } from "@/components/ui/button";
import { cargarCumplimiento } from "@/lib/cumplimiento-servidor";
import { ES_RAYOS_X, TIPOS_OBLIGACION, type FilaCumplimiento, type GrupoCumplimiento } from "@/lib/cumplimiento";
import { fechaCorta } from "@/lib/fechas";
import { ADMIN } from "@/lib/roles";
import { exigirContexto } from "@/lib/sesion";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";

export const dynamic = "force-dynamic";

const GRUPOS: GrupoCumplimiento[] = ["Facturación y reportes", "Habilitación y rayos X", "Historia clínica y datos"];
const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

const formDe = (o: NonNullable<FilaCumplimiento["obligacion"]>): ObligacionForm => ({
  id: o.id, tipo: o.tipo, numero: o.numero, entidad: o.entidad ?? "", categoria: o.categoria ?? "",
  fechaExpedicion: iso(o.fechaExpedicion), fechaVencimiento: iso(o.fechaVencimiento), notas: o.notas ?? "",
});

export default async function Cumplimiento() {
  const ctx = await exigirContexto(ADMIN);
  const [items, tipo] = await Promise.all([cargarCumplimiento(ctx.organizationId), tipoDeCentro(ctx.organizationId)]);
  const permitidos = TIPOS_OBLIGACION.filter((t) => !(ES_RAYOS_X(t) && tipo === "LABORATORIO_DENTAL"));

  return (
    <div className="space-y-8">
      <EncabezadoPagina
        titulo="Cumplimiento"
        descripcion="Estado de las obligaciones legales de tu centro: lo que la app ya hace, lo que falta y lo que vence pronto. Lo que depende de las credenciales del prestador aparece como pendiente."
        acciones={<ObligacionSheet tiposPermitidos={permitidos} />}
      />
      {GRUPOS.map((grupo, i) => (
        <section key={grupo} aria-labelledby={`g-${i}`} className="space-y-2">
          <h2 id={`g-${i}`} className="px-1 text-sm font-medium text-muted-foreground">{grupo}</h2>
          <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl bg-card shadow-sm">
            {items.filter((f) => f.grupo === grupo).map((f) => (
              <li key={f.clave} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <EstadoCumplimientoBadge estado={f.estado} />
                    <h3 className="text-base font-medium">{f.titulo}</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">{f.norma}</p>
                  <p className="text-sm">
                    {f.motivo}
                    {f.fecha && <span className="text-muted-foreground"> · {fechaCorta(f.fecha, true)}</span>}
                  </p>
                  {f.haceLaApp && <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">La app ya hace:</span> {f.haceLaApp}</p>}
                  {f.falta && <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Falta:</span> {f.falta}</p>}
                </div>
                <div className="shrink-0">
                  {f.obligacion ? <ObligacionSheet obligacion={formDe(f.obligacion)} tiposPermitidos={permitidos} />
                    : f.registrar ? <ObligacionSheet tipoInicial={f.registrar} tiposPermitidos={permitidos} etiqueta="Registrar" />
                    : f.href ? <Button asChild variant="ghost" size="sm"><Link href={f.href}>Resolver</Link></Button> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

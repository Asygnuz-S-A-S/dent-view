import { ChevronDown, Search, X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ORDENES_LISTA, type FiltrosPacientes } from "@/lib/pacientes-filtro";

const selectClase = "h-9 max-md:h-11 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring dark:bg-input/30";

/** Filtros por URL (GET): se pueden compartir y sobreviven al recargar. */
export function FiltrosPacientesForm({ f, doctores, activos }: { f: FiltrosPacientes; doctores: { id: string; nombre: string }[] | null; activos: boolean }) {
  // Cuántos de los filtros plegados están puestos; con alguno, el bloque sale abierto.
  const enMas = [f.doctor, f.especialidad, f.desde, f.hasta, f.orden !== "nombre", f.pendientes, f.cartera].filter(Boolean).length;
  return (
    <form role="search" aria-label="Filtros de pacientes" className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid min-w-0 flex-1 basis-60 gap-1.5 sm:max-w-md">
          <Label htmlFor="f-q">Buscar</Label>
          <Input id="f-q" name="q" defaultValue={f.q} placeholder="Nombre, documento o # de orden" aria-label="Buscar paciente" />
        </div>
        <Button type="submit" variant="secondary"><Search /> Buscar</Button>
        {activos && <Button asChild variant="ghost"><Link href="/pacientes"><X /> Limpiar</Link></Button>}
      </div>
      <details open={enMas > 0} className="group">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          Más filtros{enMas > 0 && ` (${enMas} ${enMas === 1 ? "activo" : "activos"})`}
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <div className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-4">
          {doctores && (
            <div className="grid gap-1.5">
              <Label htmlFor="f-doctor">Doctor remitente</Label>
              <select id="f-doctor" name="doctor" defaultValue={f.doctor} className={selectClase}>
                <option value="">Todos</option>
                {doctores.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
              </select>
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="f-esp">Especialidad</Label>
            <Input id="f-esp" name="especialidad" defaultValue={f.especialidad} placeholder="Ortodoncia…" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="f-desde">Último estudio desde</Label>
            <Input id="f-desde" name="desde" type="date" defaultValue={f.desde} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="f-hasta">Último estudio hasta</Label>
            <Input id="f-hasta" name="hasta" type="date" defaultValue={f.hasta} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="f-orden">Ordenar por</Label>
            <select id="f-orden" name="orden" defaultValue={f.orden} className={selectClase}>
              {Object.entries(ORDENES_LISTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <fieldset className="flex flex-wrap items-end gap-x-5 gap-y-2 text-sm sm:col-span-2">
            <legend className="sr-only">Solo pacientes con</legend>
            <label className="flex items-center gap-2"><input type="checkbox" name="pendientes" value="1" defaultChecked={f.pendientes} className="size-4 accent-primary" /> Estudios pendientes</label>
            {doctores && <label className="flex items-center gap-2"><input type="checkbox" name="cartera" value="1" defaultChecked={f.cartera} className="size-4 accent-primary" /> Cartera pendiente</label>}
          </fieldset>
          <div className="flex items-end sm:col-span-2 lg:col-span-4">
            <Button type="submit" variant="secondary">Aplicar filtros</Button>
          </div>
        </div>
      </details>
    </form>
  );
}

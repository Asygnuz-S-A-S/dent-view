"use client";

import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { guardarObligacion } from "@/app/(app)/cumplimiento/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsMobile } from "@/hooks/use-mobile";
import { ETIQUETA_OBLIGACION, type TipoObligacion } from "@/lib/cumplimiento";

export type ObligacionForm = {
  id: string; tipo: TipoObligacion; numero: string; entidad: string; categoria: string;
  fechaExpedicion: string; fechaVencimiento: string; notas: string; // fechas YYYY-MM-DD
};

/** Alta o edición de una licencia o habilitación. Hoja inferior en móvil, lateral en escritorio. */
export function ObligacionSheet({ obligacion, tipoInicial, tiposPermitidos, etiqueta }: {
  obligacion?: ObligacionForm; tipoInicial?: TipoObligacion; tiposPermitidos: TipoObligacion[]; etiqueta?: string;
}) {
  const router = useRouter();
  const movil = useIsMobile();
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<TipoObligacion>(obligacion?.tipo ?? tipoInicial ?? tiposPermitidos[0]);
  const [categoria, setCategoria] = useState(obligacion?.categoria ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const p = obligacion ? "ob-" + obligacion.id : "ob-nueva-" + (tipoInicial ?? "");

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "");
    setError(null);
    iniciar(async () => {
      const r = await guardarObligacion({
        id: obligacion?.id, tipo, numero: v("numero"), entidad: v("entidad"), categoria: tipo === "LICENCIA_RAYOS_X" ? (categoria as "I" | "II") || undefined : undefined,
        fechaExpedicion: v("fechaExpedicion"), fechaVencimiento: v("fechaVencimiento"), notas: v("notas"),
      });
      if (r.error) return setError(r.error);
      setAbierto(false);
      toast.success(obligacion ? "Obligación actualizada" : "Obligación registrada");
      router.refresh();
    });
  }

  return (
    <Sheet open={abierto} onOpenChange={(o) => { setAbierto(o); if (o) setError(null); }}>
      <SheetTrigger asChild>
        {obligacion
          ? <Button variant="ghost" size="sm"><Pencil /> Editar<span className="sr-only"> {ETIQUETA_OBLIGACION[obligacion.tipo]} {obligacion.numero}</span></Button>
          : <Button variant={tipoInicial ? "ghost" : "default"} size={tipoInicial ? "sm" : "default"}><Plus /> {etiqueta ?? "Registrar obligación"}</Button>}
      </SheetTrigger>
      <SheetContent side={movil ? "bottom" : "right"} className="gap-0 p-0 sm:max-w-md">
        <SheetHeader className="pr-12">
          <SheetTitle className="text-lg">{obligacion ? "Editar obligación" : "Registrar obligación"}</SheetTitle>
          <SheetDescription>Licencias y habilitación con fecha de vencimiento. La app te avisa en tu inicio desde 90 días antes del vencimiento.</SheetDescription>
        </SheetHeader>
        <form onSubmit={enviar} className="flex min-h-0 flex-1 flex-col">
          <div className="grid flex-1 content-start gap-4 overflow-y-auto px-4 pb-4">
            <div className="grid gap-2">
              <Label htmlFor={`${p}-tipo`}>Tipo</Label>
              <Select value={tipo} onValueChange={(t) => setTipo(t as TipoObligacion)} disabled={!!obligacion}>
                <SelectTrigger id={`${p}-tipo`} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {tiposPermitidos.map((t) => <SelectItem key={t} value={t}>{ETIQUETA_OBLIGACION[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${p}-numero`}>Número</Label>
              <Input id={`${p}-numero`} name="numero" required maxLength={60} defaultValue={obligacion?.numero} autoComplete="off" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${p}-entidad`}>Entidad que la expide</Label>
              <Input id={`${p}-entidad`} name="entidad" maxLength={120} defaultValue={obligacion?.entidad} autoComplete="off" />
            </div>
            {tipo === "LICENCIA_RAYOS_X" && (
              <div className="grid gap-2">
                <span id={`${p}-cat`} className="text-sm font-medium">Categoría</span>
                <ToggleGroup type="single" variant="outline" value={categoria} onValueChange={setCategoria} aria-labelledby={`${p}-cat`} aria-label="Categoría">
                  <ToggleGroupItem value="I" className="min-h-11 min-w-16">I</ToggleGroupItem>
                  <ToggleGroupItem value="II" className="min-h-11 min-w-16">II</ToggleGroupItem>
                </ToggleGroup>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor={`${p}-exp`}>Expedición</Label>
                <Input id={`${p}-exp`} name="fechaExpedicion" type="date" defaultValue={obligacion?.fechaExpedicion} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${p}-ven`}>Vencimiento</Label>
                <Input id={`${p}-ven`} name="fechaVencimiento" type="date" required defaultValue={obligacion?.fechaVencimiento} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${p}-notas`}>Notas</Label>
              <Textarea id={`${p}-notas`} name="notas" maxLength={500} rows={3} defaultValue={obligacion?.notas} />
            </div>
            {error && <p role="alert" className="text-sm text-danger-ink">{error}</p>}
          </div>
          <SheetFooter className="flex-row justify-end gap-2 px-4 pb-4">
            <Button type="button" variant="ghost" onClick={() => setAbierto(false)}>Cancelar</Button>
            <Button type="submit" disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar"}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

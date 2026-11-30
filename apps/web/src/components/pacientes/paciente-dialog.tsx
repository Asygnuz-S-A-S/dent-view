"use client";

import { ChevronDown, Pencil, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { cargarRipsPaciente, guardarPaciente, type DatosRipsPaciente } from "@/app/(app)/pacientes/actions";
import { Button } from "@/components/ui/button";
import { ConfirmarAccion } from "@/components/comunes/confirmar-accion";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";
import { SEXOS, TIPOS_USUARIO, ZONAS } from "@/lib/catalogos/referencias-rips";
import { TIPOS_DOCUMENTO } from "@/lib/pacientes";

export type PacienteForm = {
  id: string;
  tipoDocumento: string;
  numeroDocumento: string;
  nombre: string;
  fechaNacimiento: string; // YYYY-MM-DD
  celular: string;
  correo: string;
  direccion: string;
  alertas: string;
  notas: string;
};

const CAMPOS_VISIBLES = ["tipoDocumento", "numeroDocumento", "nombre", "celular"];

export function PacienteDialog({ paciente, open, onOpenChange }: {
  paciente?: PacienteForm;
  /** Modo controlado (sin botón propio): lo abre quien lo monta, p. ej. la paleta de comandos. */
  open?: boolean; onOpenChange?: (abierto: boolean) => void;
}) {
  const router = useRouter();
  const movil = useIsMobile();
  const [interno, setInterno] = useState(false);
  const controlado = open !== undefined;
  const abierto = controlado ? open : interno;
  const setAbierto = (o: boolean) => { if (!o) { setSucio(false); setConfirmando(false); } controlado ? onOpenChange?.(o) : setInterno(o); };
  const [sucio, setSucio] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [mas, setMas] = useState(!!paciente);
  const [error, setError] = useState<{ mensaje: string; campo?: string } | null>(null);
  const [pendiente, iniciar] = useTransition();
  const vacio: DatosRipsPaciente = { sexo: "", codMunicipio: "", codPaisResidencia: "170", zonaTerritorial: "", tipoUsuarioDefecto: "", aseguradoraNit: "" };
  const [rips, setRips] = useState<DatosRipsPaciente>(vacio);
  const [ripsListo, setRipsListo] = useState(!paciente);
  const setR = (k: keyof DatosRipsPaciente, v: string) => { setSucio(true); setRips((r) => ({ ...r, [k]: v })); };

  // En edición los datos RIPS se piden al abrir (la ficha no los envía).
  useEffect(() => {
    if (!abierto || !paciente) return;
    let activo = true;
    cargarRipsPaciente(paciente.id).then((d) => { if (activo && d) { setRips(d); setRipsListo(true); } });
    return () => { activo = false; };
  }, [abierto, paciente]);

  // Campo con error de validación: se marca y se enlaza al mensaje para lectores de pantalla.
  const inv = (name: string) => (error?.campo === name ? { "aria-invalid": true as const, "aria-describedby": "paciente-error" } : {});

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    setError(null);
    iniciar(async () => {
      const r = await guardarPaciente(datos);
      if ("error" in r) {
        // Un error en un campo plegado abre "Más datos" para que se vea.
        if (r.campo && !CAMPOS_VISIBLES.includes(r.campo)) setMas(true);
        return setError({ mensaje: r.error, campo: r.campo });
      }
      if ("existente" in r) {
        toast.info("Este paciente ya está registrado en el centro");
        router.push(`/pacientes/${r.existente}`);
        return setAbierto(false);
      }
      setAbierto(false);
      if (!paciente) setRips(vacio);
      router.refresh();
      if (paciente) toast.success("Paciente actualizado");
      else toast.success("Paciente creado", { action: { label: "Abrir ficha", onClick: () => router.push(`/pacientes/${r.id}`) } });
    });
  }

  return (
    <>
    {/* Esc, el fondo o la X con datos escritos piden confirmar; "Cancelar" con datos escritos pide lo mismo. */}
    <Sheet open={abierto} onOpenChange={(o) => { if (o) return setAbierto(true); if (sucio) return setConfirmando(true); setAbierto(false); if (!paciente) setRips(vacio); /* alta: no arrastrar datos al siguiente */ }}>
      {!controlado && (
        <SheetTrigger asChild>
          {paciente ? (
            <Button variant="outline" size="sm"><Pencil /> Editar</Button>
          ) : (
            <Button><UserPlus /> Nuevo paciente</Button>
          )}
        </SheetTrigger>
      )}
      <SheetContent side={movil ? "bottom" : "right"} className="gap-0 p-0 sm:max-w-md">
        <SheetHeader className="pr-12">
          <SheetTitle className="text-lg">{paciente ? "Editar paciente" : "Nuevo paciente"}</SheetTitle>
          <SheetDescription>
            Si el documento ya existe en la plataforma, se vincula al centro sin duplicarlo.
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={enviar} onInput={() => setSucio(true)} onInvalidCapture={(e) => { if ((e.target as HTMLElement).closest("details")) setMas(true); }} className="flex min-h-0 flex-1 flex-col">
          <div className="grid flex-1 content-start gap-4 overflow-y-auto px-4 pb-4">
          {paciente && <input type="hidden" name="id" value={paciente.id} />}
          <div className="grid gap-2">
            <Label htmlFor="tipoDocumento">Tipo de documento</Label>
            {/* En edición el documento es la identidad de la persona: no se cambia. */}
            <Select name="tipoDocumento" defaultValue={paciente?.tipoDocumento ?? "CC"} disabled={!!paciente}>
              <SelectTrigger id="tipoDocumento" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIPOS_DOCUMENTO.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
            {paciente && <input type="hidden" name="tipoDocumento" value={paciente.tipoDocumento} />}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="numeroDocumento">Número de documento</Label>
            <Input id="numeroDocumento" name="numeroDocumento" {...inv("numeroDocumento")} required defaultValue={paciente?.numeroDocumento} readOnly={!!paciente} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="nombre">Nombre completo</Label>
            <Input id="nombre" name="nombre" {...inv("nombre")} required defaultValue={paciente?.nombre} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="celular">Celular</Label>
            <Input id="celular" name="celular" {...inv("celular")} type="tel" defaultValue={paciente?.celular} />
          </div>
          <details open={mas} onToggle={(e) => setMas(e.currentTarget.open)} className="group rounded-xl bg-muted/50 px-3 py-1">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              Más datos <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
            </summary>
            <div className="grid gap-4 pb-3 pt-2">
          <div className="grid gap-2">
            <Label htmlFor="fechaNacimiento">Fecha de nacimiento</Label>
            <Input id="fechaNacimiento" name="fechaNacimiento" type="date" defaultValue={paciente?.fechaNacimiento} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="correo">Correo</Label>
            <Input id="correo" name="correo" {...inv("correo")} type="email" defaultValue={paciente?.correo} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="direccion">Dirección</Label>
            <Input id="direccion" name="direccion" {...inv("direccion")} defaultValue={paciente?.direccion} />
          </div>
          <div className="grid gap-2 ">
            <Label htmlFor="alertas">Alertas (alergias, embarazo, condiciones)</Label>
            <Textarea id="alertas" name="alertas" {...inv("alertas")} rows={2} defaultValue={paciente?.alertas} />
          </div>
          <div className="grid gap-2 ">
            <Label htmlFor="notas">Notas</Label>
            <Textarea id="notas" name="notas" {...inv("notas")} rows={2} defaultValue={paciente?.notas} />
          </div>
          <fieldset className="grid items-start gap-4 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">Datos para RIPS (opcional)</legend>
            {ripsListo && <input type="hidden" name="ripsCargado" value="1" />}
            {([["sexo", "Sexo", SEXOS], ["zonaTerritorial", "Zona de residencia", ZONAS], ["tipoUsuarioDefecto", "Tipo de usuario habitual", TIPOS_USUARIO]] as const).map(([k, etiqueta, ops]) => (
              <div key={k} className="grid gap-2">
                <Label htmlFor={`rips-${k}`}>{etiqueta}</Label>
                <Select value={rips[k] || "_"} onValueChange={(v) => setR(k, v === "_" ? "" : v)} disabled={!ripsListo}>
                  <SelectTrigger id={`rips-${k}`} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_">Sin definir</SelectItem>
                    {ops.map((o) => <SelectItem key={o.valor} value={o.valor}>{o.valor} · {o.etiqueta}</SelectItem>)}
                  </SelectContent>
                </Select>
                <input type="hidden" name={k} value={rips[k]} />
              </div>
            ))}
            <div className="grid gap-2">
              <Label htmlFor="codMunicipio">Municipio de residencia (DIVIPOLA)</Label>
              <Input id="codMunicipio" name="codMunicipio" inputMode="numeric" pattern="\d{5}" maxLength={5} placeholder="Ej. 11001" aria-describedby="ayuda-divipola" value={rips.codMunicipio} disabled={!ripsListo} onChange={(e) => setR("codMunicipio", e.target.value.replace(/\D/g, ""))} />
              <p id="ayuda-divipola" className="text-xs text-muted-foreground">Código de 5 dígitos del DANE (departamento + municipio). Bogotá: 11001.</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="codPaisResidencia">País de residencia (código)</Label>
              <Input id="codPaisResidencia" name="codPaisResidencia" inputMode="numeric" maxLength={3} placeholder="170" value={rips.codPaisResidencia} disabled={!ripsListo} onChange={(e) => setR("codPaisResidencia", e.target.value.replace(/\D/g, ""))} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="aseguradoraNit">NIT de la aseguradora</Label>
              <Input id="aseguradoraNit" name="aseguradoraNit" value={rips.aseguradoraNit} disabled={!ripsListo} onChange={(e) => setR("aseguradoraNit", e.target.value)} />
            </div>
          </fieldset>
            </div>
          </details>
          {error && <p id="paciente-error" role="alert" className="text-sm text-destructive">{error.mensaje}</p>}
          </div>
          <SheetFooter className="mt-0 flex-row justify-end border-t border-(--vidrio-borde)">
            <Button type="button" variant="outline" onClick={() => { if (sucio) return setConfirmando(true); setAbierto(false); if (!paciente) setRips(vacio); }}>Cancelar</Button>
            <Button type="submit" disabled={pendiente || !ripsListo}>{pendiente ? "Guardando…" : "Guardar"}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
    <ConfirmarAccion open={confirmando} onOpenChange={setConfirmando} titulo="¿Descartar lo escrito?" descripcion="Si cierras ahora, se pierden los datos que ya escribiste." confirmar="Descartar" onConfirmar={() => { setAbierto(false); if (!paciente) setRips(vacio); }} />
    </>
  );
}

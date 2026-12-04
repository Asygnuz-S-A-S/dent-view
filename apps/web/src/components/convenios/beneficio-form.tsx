"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { guardarBeneficio } from "@/app/(app)/convenios/beneficios/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AVISO_LEGAL_BENEFICIO, ETIQUETA_ENTREGA, ETIQUETA_TIPO_BENEFICIO, type EntregaBeneficio, type TipoBeneficio } from "@/lib/convenio-beneficio";

export type BeneficioInicial = {
  activo: boolean; version: number; doctorId: string | null; tipo: TipoBeneficio; valor: number; entrega: EntregaBeneficio;
  vigenteDesde: string | null; vigenteHasta: string | null; topeMensual: number | null;
  tramos: { desde: number; valor: number }[]; servicios: { servicioId: string; tipo: TipoBeneficio; valor: number }[];
};
const SIN_DOCTOR = "__ninguno";
const num = (v: string) => (v.trim() === "" ? NaN : Number(v));

/** Configuración del beneficio por volumen de un convenio (solo admin). Cambiar las reglas sube la versión; lo ya generado no cambia. */
export function BeneficioForm({ convenioId, inicial, doctores, servicios }: {
  convenioId: string; inicial: BeneficioInicial | null; doctores: { id: string; nombre: string }[]; servicios: { id: string; nombre: string }[];
}) {
  const [activo, setActivo] = useState(inicial?.activo ?? true);
  const [tipo, setTipo] = useState<TipoBeneficio>(inicial?.tipo ?? "PORCENTAJE");
  const [valor, setValor] = useState(inicial ? String(inicial.valor) : "");
  const [entrega, setEntrega] = useState<EntregaBeneficio>(inicial?.entrega ?? "SALDO_A_FAVOR");
  const [doctorId, setDoctorId] = useState(inicial?.doctorId ?? SIN_DOCTOR);
  const [desde, setDesde] = useState(inicial?.vigenteDesde ?? "");
  const [hasta, setHasta] = useState(inicial?.vigenteHasta ?? "");
  const [tope, setTope] = useState(inicial?.topeMensual ? String(inicial.topeMensual) : "");
  const [tramos, setTramos] = useState((inicial?.tramos ?? []).map((t) => ({ desde: String(t.desde), valor: String(t.valor) })));
  const [excepciones, setExcepciones] = useState((inicial?.servicios ?? []).map((s) => ({ servicioId: s.servicioId, tipo: s.tipo, valor: String(s.valor) })));
  const [version, setVersion] = useState(inicial?.version ?? 0);
  const [pendiente, iniciar] = useTransition();
  const unidad = tipo === "PORCENTAJE" ? "%" : "$";

  const guardar = () =>
    iniciar(async () => {
      const r = await guardarBeneficio({
        convenioId, activo, tipo, valor: num(valor), entrega, doctorId: doctorId === SIN_DOCTOR ? null : doctorId, vigenteDesde: desde, vigenteHasta: hasta,
        topeMensual: tope.trim() ? num(tope) : null,
        tramos: tramos.map((t) => ({ desde: num(t.desde), valor: num(t.valor) })),
        servicios: excepciones.map((s) => ({ servicioId: s.servicioId, tipo: s.tipo, valor: num(s.valor) })),
      });
      if (r.error) return void toast.error(r.error);
      setVersion(r.version ?? version);
      toast.success("Beneficio por volumen guardado");
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Beneficio por volumen {version > 0 && <span className="text-sm font-normal text-muted-foreground">· versión {version}</span>}</CardTitle>
        <CardDescription>Para el cliente (doctor o consultorio) que compra los estudios de sus pacientes y los paga. Se calcula sobre lo efectivamente pagado por él.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <p role="note" className="rounded-lg bg-warning-soft p-3 text-sm text-warning-ink">{AVISO_LEGAL_BENEFICIO}</p>

        <div className="flex items-center gap-3">
          <Switch id="beneficio-activo" checked={activo} onCheckedChange={setActivo} aria-label="Beneficio por volumen activo" />
          <Label htmlFor="beneficio-activo">Beneficio activo para este convenio</Label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="beneficio-tipo">Tipo</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoBeneficio)}>
              <SelectTrigger id="beneficio-tipo" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(ETIQUETA_TIPO_BENEFICIO) as TipoBeneficio[]).map((t) => <SelectItem key={t} value={t}>{ETIQUETA_TIPO_BENEFICIO[t]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="beneficio-valor">Valor base ({unidad})</Label>
            <Input id="beneficio-valor" type="number" min={0} step={tipo === "PORCENTAJE" ? "0.01" : "1"} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="beneficio-entrega">Forma de entrega</Label>
            <Select value={entrega} onValueChange={(v) => setEntrega(v as EntregaBeneficio)}>
              <SelectTrigger id="beneficio-entrega" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(ETIQUETA_ENTREGA) as EntregaBeneficio[]).map((t) => <SelectItem key={t} value={t}>{ETIQUETA_ENTREGA[t]}</SelectItem>)}</SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{entrega === "SALDO_A_FAVOR" ? "Se acumula al cerrar cada mes y se usa como medio de pago en compras futuras." : "El saldo liquidado se descuenta automáticamente en la siguiente cuenta de cobro del pagador."}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="beneficio-doctor">Doctor que paga (opcional)</Label>
            <Select value={doctorId} onValueChange={setDoctorId}>
              <SelectTrigger id="beneficio-doctor" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={SIN_DOCTOR}>Solo las cuentas a cargo de este convenio</SelectItem>
                {doctores.map((d) => <SelectItem key={d.id} value={d.id}>{d.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Si eliges un doctor, sus cuentas «a cargo del doctor» también suman a este convenio.</p>
          </div>
          <div className="space-y-1.5"><Label htmlFor="beneficio-desde">Vigente desde</Label><Input id="beneficio-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="beneficio-hasta">Vigente hasta</Label><Input id="beneficio-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
          <div className="space-y-1.5">
            <Label htmlFor="beneficio-tope">Tope mensual en COP (opcional)</Label>
            <Input id="beneficio-tope" type="number" min={1} step={1000} inputMode="numeric" value={tope} onChange={(e) => setTope(e.target.value)} />
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Tramos por volumen mensual</legend>
          <p className="text-xs text-muted-foreground">Desde el estudio número N del mes se usa otro valor (por ejemplo, del 11 en adelante 8 %). Antes del primer tramo rige el valor base.</p>
          {tramos.map((t, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2">
              <div className="space-y-1"><Label htmlFor={`tramo-desde-${i}`} className="text-xs">Desde el estudio</Label><Input id={`tramo-desde-${i}`} className="w-28" type="number" min={2} value={t.desde} onChange={(e) => setTramos(tramos.map((x, j) => (j === i ? { ...x, desde: e.target.value } : x)))} /></div>
              <div className="space-y-1"><Label htmlFor={`tramo-valor-${i}`} className="text-xs">Valor ({unidad})</Label><Input id={`tramo-valor-${i}`} className="w-32" type="number" min={0} step="0.01" value={t.valor} onChange={(e) => setTramos(tramos.map((x, j) => (j === i ? { ...x, valor: e.target.value } : x)))} /></div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Quitar tramo ${i + 1}`} onClick={() => setTramos(tramos.filter((_, j) => j !== i))}><Trash2 /></Button>
            </div>
          ))}
          {tramos.length < 10 && <Button type="button" variant="outline" size="sm" onClick={() => setTramos([...tramos, { desde: "", valor: "" }])}><Plus /> Agregar tramo</Button>}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Excepciones por servicio</legend>
          <p className="text-xs text-muted-foreground">Un servicio con excepción usa su propio valor y no los tramos.</p>
          {excepciones.map((s, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2">
              <div className="min-w-48 flex-1 space-y-1">
                <Label htmlFor={`exc-servicio-${i}`} className="text-xs">Servicio</Label>
                <Select value={s.servicioId} onValueChange={(v) => setExcepciones(excepciones.map((x, j) => (j === i ? { ...x, servicioId: v } : x)))}>
                  <SelectTrigger id={`exc-servicio-${i}`} className="w-full"><SelectValue placeholder="Elige un servicio" /></SelectTrigger>
                  <SelectContent>{servicios.map((v) => <SelectItem key={v.id} value={v.id}>{v.nombre}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`exc-tipo-${i}`} className="text-xs">Tipo</Label>
                <Select value={s.tipo} onValueChange={(v) => setExcepciones(excepciones.map((x, j) => (j === i ? { ...x, tipo: v as TipoBeneficio } : x)))}>
                  <SelectTrigger id={`exc-tipo-${i}`} className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>{(Object.keys(ETIQUETA_TIPO_BENEFICIO) as TipoBeneficio[]).map((t) => <SelectItem key={t} value={t}>{ETIQUETA_TIPO_BENEFICIO[t]}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label htmlFor={`exc-valor-${i}`} className="text-xs">Valor</Label><Input id={`exc-valor-${i}`} className="w-32" type="number" min={0} step="0.01" value={s.valor} onChange={(e) => setExcepciones(excepciones.map((x, j) => (j === i ? { ...x, valor: e.target.value } : x)))} /></div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Quitar excepción ${i + 1}`} onClick={() => setExcepciones(excepciones.filter((_, j) => j !== i))}><Trash2 /></Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setExcepciones([...excepciones, { servicioId: "", tipo: "PORCENTAJE", valor: "" }])}><Plus /> Agregar excepción</Button>
        </fieldset>

        <Button onClick={guardar} disabled={pendiente} className="max-md:h-11">{pendiente ? "Guardando…" : "Guardar beneficio"}</Button>
      </CardContent>
    </Card>
  );
}

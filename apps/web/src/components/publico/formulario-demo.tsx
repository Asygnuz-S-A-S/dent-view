"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { enviarSolicitud, type EstadoDemo } from "@/app/(publico)/demo/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CAMPO_TRAMPA, type Campo } from "@/lib/solicitud-demo-campos";
import { ETIQUETA_TIPO, TIPOS_CENTRO } from "@/lib/tipo-centro";

const inicial: EstadoDemo = { estado: "inicial" };
const claseSelect = "h-11 w-full rounded-lg border border-input bg-background px-2.5 text-base dark:bg-input/30 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive md:text-sm";

export function FormularioDemo() {
  const [estado, accion, enviando] = useActionState(enviarSolicitud, inicial);
  const formulario = useRef<HTMLFormElement>(null);
  const exito = useRef<HTMLDivElement>(null);
  const aviso = useRef<HTMLParagraphElement>(null);

  // Foco al primer campo con error, al mensaje de espera o al estado de éxito.
  useEffect(() => {
    if (estado.estado === "ok") exito.current?.focus();
    else if (estado.estado === "espera") aviso.current?.focus();
    else if (estado.estado === "error") formulario.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [estado]);

  if (estado.estado === "ok")
    return (
      <div ref={exito} role="status" tabIndex={-1} className="rounded-lg p-2 text-center outline-none">
        <h2 className="text-xl font-semibold">Recibimos tu solicitud</h2>
        <p className="mt-2 text-muted-foreground">Te escribiremos pronto al correo o celular que nos dejaste.</p>
        <Link href="/" className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4">Volver al inicio</Link>
      </div>
    );

  const v = estado.valores ?? {};
  const err = (c: Campo) => estado.errores?.[c];
  const ayuda = (c: Campo) => (err(c) ? { "aria-invalid": true as const, "aria-describedby": `err-${c}` } : {});
  const msg = (c: Campo) => (err(c) ? <p id={`err-${c}`} className="text-sm text-destructive">{err(c)}</p> : null);

  return (
    <form ref={formulario} action={accion} noValidate className="grid gap-4">
      <h2 className="text-xl font-semibold">Cuéntanos de tu centro</h2>
      {estado.estado === "espera" && (
        <p ref={aviso} role="alert" tabIndex={-1} className="rounded-lg border border-destructive/40 p-3 text-sm outline-none">Recibimos varias solicitudes desde tu conexión. Inténtalo de nuevo en una hora.</p>
      )}
      <div className="grid gap-2">
        <Label htmlFor="nombre">Nombre</Label>
        <Input id="nombre" name="nombre" autoComplete="name" maxLength={80} required defaultValue={v.nombre} className="h-11 bg-background" {...ayuda("nombre")} />
        {msg("nombre")}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="centro">Centro</Label>
        <Input id="centro" name="centro" autoComplete="organization" maxLength={120} required defaultValue={v.centro} className="h-11 bg-background" {...ayuda("centro")} />
        {msg("centro")}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="tipoCentro">Tipo de centro</Label>
        <select key={v.tipoCentro ?? ""} id="tipoCentro" name="tipoCentro" required defaultValue={v.tipoCentro ?? ""} onChange={(e) => { delete e.currentTarget.dataset.auto; }} className={claseSelect} {...ayuda("tipoCentro")}>
          <option value="" disabled>Elige una opción</option>
          {TIPOS_CENTRO.map((t) => <option key={t} value={t}>{ETIQUETA_TIPO[t]}</option>)}
        </select>
        {msg("tipoCentro")}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="ciudad">Ciudad</Label>
        <Input id="ciudad" name="ciudad" autoComplete="address-level2" maxLength={80} required defaultValue={v.ciudad} className="h-11 bg-background" {...ayuda("ciudad")} />
        {msg("ciudad")}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="celular">Celular</Label>
        <Input id="celular" name="celular" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} required defaultValue={v.celular} className="h-11 bg-background" {...ayuda("celular")} />
        {msg("celular")}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="correo">Correo</Label>
        <Input id="correo" name="correo" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} required defaultValue={v.correo} className="h-11 bg-background" {...ayuda("correo")} />
        {msg("correo")}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="mensaje">Mensaje (opcional)</Label>
        <Textarea id="mensaje" name="mensaje" maxLength={1000} rows={3} defaultValue={v.mensaje} className="min-h-24 bg-background" {...ayuda("mensaje")} />
        {msg("mensaje")}
      </div>
      <div className="grid gap-1">
        <label htmlFor="consentimiento" className="flex min-h-11 items-start gap-3 py-2 text-sm">
          <input id="consentimiento" name="consentimiento" type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--marca-tinta)] dark:accent-[var(--marca-coral)]" {...ayuda("consentimiento")} />
          <span>
            Autorizo el tratamiento de mis datos para que me contacten sobre Mesial Hub, según la Ley 1581 de 2012 y el{" "}
            <Link href="/privacidad" target="_blank" rel="noopener" className="underline underline-offset-4">aviso de privacidad<span className="sr-only"> (se abre en otra pestaña)</span></Link>.
          </span>
        </label>
        {msg("consentimiento")}
      </div>
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <input name={CAMPO_TRAMPA} tabIndex={-1} autoComplete="off" />
      </div>
      <Button type="submit" size="lg" disabled={enviando} className="h-11 bg-marca-coral text-marca-coral-ink hover:bg-marca-coral/85">{enviando ? "Enviando…" : "Solicita una demo"}</Button>
    </form>
  );
}

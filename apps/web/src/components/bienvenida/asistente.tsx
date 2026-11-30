"use client";

import { Check, Copy, Download, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FormClave } from "@/components/perfil/formularios";
import { FormMfa } from "@/components/perfil/mfa";
import { Logo } from "@/components/marca/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type PasoBienvenida } from "@/lib/bienvenida";
import { cn } from "@/lib/utils";

const TITULO: Record<PasoBienvenida, string> = {
  bienvenida: "Bienvenida", clave: "Contraseña", mfa: "Verificación en 2 pasos", respaldo: "Códigos de respaldo", listo: "Listo",
};
const TIENDAS = [
  { app: "Google Authenticator", url: "https://support.google.com/accounts/answer/1066447" },
  { app: "Microsoft Authenticator", url: "https://www.microsoft.com/security/mobile-authenticator-app" },
  { app: "1Password", url: "https://1password.com/downloads/" },
];

/** Asistente de primer ingreso: reutiliza FormClave y FormMfa; los pasos no pendientes ya no están en `pasos`. */
export function Asistente({ nombre, pasos, destino }: { nombre: string; pasos: PasoBienvenida[]; destino: string }) {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [claveNueva, setClaveNueva] = useState<string | undefined>();
  const [codigos, setCodigos] = useState<string[]>([]);
  const [guardados, setGuardados] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const paso = pasos[i]!;
  const siguiente = () => setI((n) => Math.min(n + 1, pasos.length - 1));
  const primero = nombre.split(" ")[0];

  // Foco al título del paso nuevo (lectores de pantalla y teclado).
  useEffect(() => { titulo.current?.focus(); }, [paso]);

  const textoCodigos = codigos.join("\n");
  function descargar() {
    const url = URL.createObjectURL(new Blob([`Mesial Hub - códigos de respaldo\n${textoCodigos}\n`], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url; a.download = "mesial-hub-codigos-respaldo.txt"; a.click();
    URL.revokeObjectURL(url);
  }
  const copiar = () => navigator.clipboard.writeText(textoCodigos).then(() => toast.success("Códigos copiados"), () => toast.error("No se pudo copiar"));

  const encabezados: Record<PasoBienvenida, [string, string]> = {
    bienvenida: [`Hola ${primero}, antes de empezar vamos a proteger tu cuenta`, "Te tomará un par de minutos."],
    clave: ["Cambia tu contraseña temporal", "La clave que recibiste es solo para el primer ingreso. Elige una que solo tú conozcas."],
    mfa: ["Activa la verificación en dos pasos", "Además de tu contraseña, usarás un código que cambia cada 30 segundos."],
    respaldo: ["Guarda tus códigos de respaldo", "Sirven una vez cada uno si pierdes el teléfono."],
    listo: ["Todo listo", "Tu cuenta está protegida."],
  };

  return (
    <main className="fondo-marca flex min-h-svh flex-col items-center gap-5 bg-muted px-4 py-6 md:justify-center">
      <Logo className="h-8" />
      <Card className="vidrio-grueso w-full max-w-lg shadow-xl">
        <CardHeader>
          <p className="text-xs text-muted-foreground" aria-live="polite">Paso {i + 1} de {pasos.length}: {TITULO[paso]}</p>
          <div role="progressbar" aria-label="Progreso del primer ingreso" aria-valuemin={1} aria-valuemax={pasos.length} aria-valuenow={i + 1} className="flex gap-1">
            {pasos.map((p, n) => <span key={p} className={cn("h-1.5 flex-1 rounded-full", n <= i ? "bg-primary" : "bg-border")} />)}
          </div>
          <CardTitle><h1 ref={titulo} tabIndex={-1} className="text-xl outline-none">{encabezados[paso][0]}</h1></CardTitle>
          <CardDescription>{encabezados[paso][1]}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_button]:min-h-11 [&_input]:h-11" aria-live="polite">
          {paso === "bienvenida" && (
            <>
              <p className="flex items-start gap-2 text-sm"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                Mesial Hub guarda información clínica de pacientes. Por eso las cuentas de administración se protegen en 2 pasos: aunque alguien conozca tu contraseña, no podrá entrar sin tu teléfono.</p>
              <ul className="list-inside list-disc text-sm text-muted-foreground">
                {pasos.filter((p) => p !== "bienvenida" && p !== "listo").map((p) => <li key={p}>{TITULO[p]}</li>)}
              </ul>
              <Button onClick={siguiente}>Empezar</Button>
            </>
          )}
          {paso === "clave" && <FormClave plano alTerminar={(n) => { setClaveNueva(n); siguiente(); }} />}
          {paso === "mfa" && (
            <>
              <div className="text-sm">
                <p className="font-medium">1. Instala una app de autenticación en tu teléfono:</p>
                <ul className="mt-1 grid gap-0.5">{TIENDAS.map((t) => <li key={t.app}><a className="underline underline-offset-4" href={t.url} target="_blank" rel="noreferrer noopener">{t.app}</a></li>)}</ul>
              </div>
              <FormMfa plano activo={false} claveConocida={claveNueva} alVerificar={(r) => { setCodigos(r); siguiente(); }} />
            </>
          )}
          {paso === "respaldo" && (
            <>
              <ul className="grid grid-cols-2 gap-2 rounded-md bg-muted p-3 font-mono text-sm select-all">{codigos.map((c) => <li key={c}>{c}</li>)}</ul>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={copiar}><Copy /> Copiar</Button>
                <Button variant="outline" onClick={descargar}><Download /> Descargar .txt</Button>
              </div>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="size-5" checked={guardados} onChange={(e) => setGuardados(e.target.checked)} /> Ya los guardé
              </label>
              <Button disabled={!guardados} onClick={siguiente}>Continuar</Button>
            </>
          )}
          {paso === "listo" && (
            <>
              <p className="flex items-center gap-2 text-sm"><Check className="size-4 text-primary" aria-hidden /> Contraseña y verificación en dos pasos configuradas.</p>
              <Button onClick={() => { router.push(destino); router.refresh(); }}>{destino === "/plataforma" ? "Ir a la plataforma" : "Ir a mi centro"}</Button>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

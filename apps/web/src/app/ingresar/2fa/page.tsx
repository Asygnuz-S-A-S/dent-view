"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CampoCodigo } from "@/components/comunes/campo-codigo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient, SIN_RED, sinRed } from "@/lib/auth-client";
import { MarcoAcceso } from "../marco";

export default function SegundoFactor() {
  const router = useRouter();
  const [respaldo, setRespaldo] = useState(false);
  const [error, setError] = useState("");
  const [intentos, setIntentos] = useState(0);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    const code = String(new FormData(e.currentTarget).get("codigo")).replace(/\s/g, "");
    const { error } = await (respaldo ? authClient.twoFactor.verifyBackupCode({ code }) : authClient.twoFactor.verifyTotp({ code })).catch(sinRed);
    setEnviando(false);
    if (error) {
      setIntentos((n) => n + 1);
      if (error.status === 429) return setError("Demasiados intentos. Espera un momento antes de volver a intentarlo.");
      if (error.code === SIN_RED) return setError("Sin conexión. Inténtalo de nuevo.");
      if (error.code === "INVALID_TWO_FACTOR_COOKIE" || error.code === "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE") return setError("La verificación venció. Vuelve a ingresar con tu correo y contraseña.");
      return setError("Código incorrecto.");
    }
    router.push("/inicio");
    router.refresh();
  }

  return (
    <MarcoAcceso
      titulo="Verificación en dos pasos"
      descripcion={respaldo ? "Escribe uno de tus códigos de respaldo. Cada código sirve una sola vez." : "Escribe el código de 6 dígitos de tu app de autenticación."}
    >
      <form className="grid gap-4" onSubmit={enviar}>
        <div className="grid gap-2">
          <Label htmlFor="codigo">{respaldo ? "Código de respaldo" : "Código"}</Label>
          {respaldo ? (
            <Input id="codigo" name="codigo" autoComplete="off" required autoFocus aria-invalid={error ? true : undefined} aria-describedby={error ? "error-codigo" : undefined} />
          ) : (
            // Con cada intento fallido se vacía y recupera el foco; al sexto dígito se envía solo.
            <CampoCodigo key={intentos} id="codigo" name="codigo" autoFocus error={!!error} aria-describedby={error ? "error-codigo" : undefined}
              onCompleto={(campo) => campo.form?.requestSubmit()} />
          )}
        </div>
        {error && <p id="error-codigo" className="text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" size="lg" disabled={enviando}>{enviando ? "Verificando…" : "Verificar"}</Button>
        <Button type="button" variant="link" onClick={() => { setRespaldo(!respaldo); setError(""); }}>
          {respaldo ? "Usar el código de la app" : "Usar un código de respaldo"}
        </Button>
        <Link href="/ingresar" className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline">Volver a ingresar</Link>
      </form>
    </MarcoAcceso>
  );
}

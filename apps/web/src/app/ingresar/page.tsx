"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { mensajeErrorLogin } from "@/lib/login";
import { MarcoAcceso } from "./marco";

export default function Ingresar() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [ver, setVer] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviando(true);
    const f = new FormData(e.currentTarget);
    const { data, error } = await authClient.signIn.email({
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    setEnviando(false);
    if (error) return setError(mensajeErrorLogin(error.status));
    // Cuenta con MFA: la sesión se crea solo después del código.
    if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) return router.push("/ingresar/2fa");
    router.push("/inicio");
    router.refresh();
  }

  return (
    <MarcoAcceso titulo="Ingresar" descripcion="Accede con el correo de tu centro.">
      <form className="grid gap-4" onSubmit={enviar}>
        <div className="grid gap-2">
          <Label htmlFor="email">Correo</Label>
          <Input id="email" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required aria-invalid={!!error} aria-describedby={error ? "error-ingreso" : undefined} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">Contraseña</Label>
          <div className="relative">
            <Input id="password" name="password" type={ver ? "text" : "password"} className="pr-12" autoComplete="current-password" required aria-invalid={!!error} aria-describedby={error ? "error-ingreso" : undefined} />
            <Button type="button" variant="ghost" size="icon" className="absolute inset-y-0 right-0 size-11" aria-label={ver ? "Ocultar clave" : "Mostrar clave"} aria-pressed={ver} aria-controls="password" onClick={() => setVer(!ver)}>
              {ver ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </Button>
          </div>
          {error && <p id="error-ingreso" className="text-sm text-destructive" role="alert">{error}</p>}
        </div>
        <Button type="submit" disabled={enviando}>{enviando ? "Ingresando…" : "Ingresar"}</Button>
        <Link href="/recuperar" className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline">¿Olvidaste tu contraseña?</Link>
        <Link href="/demo" className="inline-flex min-h-11 items-center justify-center text-center text-sm underline underline-offset-4">¿Tu centro aún no usa Mesial Hub? Solicita una demo</Link>
      </form>
    </MarcoAcceso>
  );
}

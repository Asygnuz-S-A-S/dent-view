import { ConTecnologia } from "@/components/marca/con-tecnologia";
import { CircleAlert } from "lucide-react";

// Código inexistente: no confirma ni niega nada más, pero conserva el pie de marca.
export default function CodigoNoValido() {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="flex items-center gap-2 text-lg font-semibold"><CircleAlert className="size-6 text-destructive" aria-hidden /> Código no válido</h1>
      <p className="text-sm text-muted-foreground">Revisa que el código esté completo. Si el problema sigue, pide al centro una copia del informe.</p>
      <ConTecnologia />
    </main>
  );
}

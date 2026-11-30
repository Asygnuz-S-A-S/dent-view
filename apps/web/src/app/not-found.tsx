import { Logo } from "@/components/marca/logo";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NoEncontrada() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo variante="simbolo" className="h-10" />
      <h1 className="text-2xl font-semibold tracking-tight">No encontramos esta página</h1>
      <p className="max-w-sm text-sm text-muted-foreground">Puede que el enlace esté mal escrito, que ya no exista o que no tengas permiso para verla.</p>
      <Button asChild><Link href="/inicio">Ir al inicio</Link></Button>
    </main>
  );
}

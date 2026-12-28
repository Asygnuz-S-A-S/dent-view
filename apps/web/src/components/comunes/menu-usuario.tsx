"use client";

import { ChevronDown, CircleUser, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SelectorTema } from "@/components/comunes/selector-tema";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";

const iniciales = (s: string) =>
  s.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

export function MenuUsuario({ nombre, correo }: { nombre: string; correo: string }) {
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-11 min-w-11 gap-2 px-1 hover:bg-card/70 @4xl/barra:pr-3">
          {/* El nombre accesible sale del texto: con aria-label no coincidía con lo que se ve (WCAG 2.5.3). */}
          <span className="sr-only">Cuenta de </span>
          <Avatar className="size-9" aria-hidden>
            <AvatarFallback className="tono tono-aqua font-semibold">{iniciales(nombre)}</AvatarFallback>
          </Avatar>
          <span className="max-w-40 truncate max-md:sr-only md:@max-4xl/barra:sr-only">{nombre}</span>
          <ChevronDown className="hidden text-muted-foreground @4xl/barra:block" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56" align="end">
        <DropdownMenuLabel className="font-normal">{correo}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/perfil"><CircleUser /> Mi perfil</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <SelectorTema />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            await authClient.signOut();
            router.push("/ingresar");
            router.refresh();
          }}
        >
          <LogOut /> Salir
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

"use client";

import { CalendarPlus, ClipboardList, ClipboardPlus, Search, UserPlus, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { buscarGlobal, type Resultado } from "@/app/(app)/buscar-actions";
import { PacienteDialog } from "@/components/pacientes/paciente-dialog";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { accionesPerfil, filtrarPorTexto, itemsVisibles, type Accion } from "@/lib/menu-perfil";
import type { TipoCentro } from "@/lib/tipo-centro";

const ICONO_ACCION = { paciente: UserPlus, cita: CalendarPlus, orden: ClipboardPlus } as const;
const DESTINO_ACCION = { cita: "/agenda?nueva=1", orden: "/ordenes/nueva" } as const;

export function BuscadorGlobal({ rol, tipo }: { rol: string; tipo: TipoCentro | null }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Resultado[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [nuevoPaciente, setNuevoPaciente] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const huboAccion = useRef(false);
  const estuvoAbierto = useRef(false);

  // Dialog sin Trigger: Radix deja el foco en body al cerrar; se devuelve al botón salvo que se ejecutara algo.
  useEffect(() => {
    if (abierto) { estuvoAbierto.current = true; huboAccion.current = false; return; }
    if (!estuvoAbierto.current) return;
    estuvoAbierto.current = false;
    const t = setTimeout(() => { if (!huboAccion.current) boton.current?.focus(); });
    return () => clearTimeout(t);
  }, [abierto]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setAbierto((a) => !a);
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) return;
    let vigente = true;
    const t = setTimeout(() => {
      setBuscando(true);
      buscarGlobal(q)
        .then((r) => vigente && setRes(r))
        .catch(() => vigente && setRes([]))
        .finally(() => vigente && setBuscando(false));
    }, 250);
    return () => { vigente = false; clearTimeout(t); };
  }, [q]);

  const ir = (r: Resultado) => {
    huboAccion.current = true;
    setAbierto(false);
    router.push(r.tipo === "paciente" ? `/pacientes/${r.id}` : `/ordenes/${r.id}`);
  };
  // Mismos destinos que el menú del rol (M5 incluido) y solo las acciones que el rol puede ejecutar.
  const acciones = filtrarPorTexto(accionesPerfil(rol, tipo), q);
  const destinos = filtrarPorTexto(itemsVisibles(rol, tipo), q);
  const ejecutar = (a: Accion) => {
    huboAccion.current = true;
    setAbierto(false);
    if (a.id === "paciente") setNuevoPaciente(true);
    else router.push(DESTINO_ACCION[a.id]);
  };
  const grupo = (tipo: Resultado["tipo"]) => (q.trim().length < 2 ? [] : res).filter((r) => r.tipo === tipo);

  return (
    <>
      <Button ref={boton} variant="outline" size="sm" className="ml-auto min-h-11 min-w-11 text-muted-foreground" onClick={() => setAbierto(true)} aria-label="Buscar pacientes y órdenes">
        <Search /> <span className="hidden sm:inline">Buscar…</span>
        {/* La pista del atajo va en un pseudo-elemento: no forma parte del texto visible del botón, que debe estar contenido en su nombre accesible (WCAG 2.5.3). */}
        <kbd aria-hidden className="pointer-events-none ml-2 hidden rounded border bg-muted px-1.5 font-mono text-[10px] after:content-['Ctrl_K'] sm:inline" />
      </Button>
      <CommandDialog open={abierto} onOpenChange={(o) => { setAbierto(o); if (!o) { setQ(""); setRes([]); } }} title="Búsqueda global" description="Busca pacientes por nombre o documento y órdenes por número">
        {/* shouldFilter=false: el servidor ya filtró. */}
        <Command shouldFilter={false}>
        <CommandInput placeholder="Paciente, documento o n.º de orden" value={q} onValueChange={setQ} />
        <CommandList>
          <CommandEmpty>{q.trim().length < 2 ? "Escribe al menos 2 caracteres." : buscando ? "Buscando…" : "Sin resultados."}</CommandEmpty>
          {acciones.length > 0 && (
            <CommandGroup heading="Acciones">
              {acciones.map((a) => {
                const Icono = ICONO_ACCION[a.id];
                return <CommandItem key={a.id} value={`acc-${a.id}`} onSelect={() => ejecutar(a)}><Icono /> {a.label}</CommandItem>;
              })}
            </CommandGroup>
          )}
          {(["paciente", "orden"] as const).map((t) => grupo(t).length > 0 && (
            <CommandGroup key={t} heading={t === "paciente" ? "Pacientes" : "Órdenes"}>
              {grupo(t).map((r) => (
                <CommandItem key={r.id} value={`${r.tipo}-${r.id}`} onSelect={() => ir(r)}>
                  {t === "paciente" ? <UserRound /> : <ClipboardList />}
                  <span className="capitalize">{r.titulo.toLowerCase()}</span>
                  <span className={`ml-auto text-xs text-muted-foreground ${r.tipo === "orden" ? "capitalize" : ""}`}>{r.tipo === "orden" ? r.detalle.toLowerCase() : r.detalle}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
          {destinos.length > 0 && (
            <CommandGroup heading="Ir a">
              {destinos.map((d) => (
                <CommandItem key={d.href} value={`nav-${d.href}`} onSelect={() => { huboAccion.current = true; setAbierto(false); router.push(d.href); }}><d.icon /> {d.label}</CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
        </Command>
      </CommandDialog>
      {accionesPerfil(rol, tipo).some((a) => a.id === "paciente") && <PacienteDialog open={nuevoPaciente} onOpenChange={setNuevoPaciente} />}
    </>
  );
}

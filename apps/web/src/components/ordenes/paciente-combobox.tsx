"use client";

import { Check, ChevronsUpDown, UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type PacienteOpcion = { id: string; nombre: string; documento: string };

// shortcut: filtra en el cliente sobre la lista que manda el servidor; pasar a búsqueda en servidor con miles de pacientes.
export function PacienteCombobox({
  pacientes, value, onChange, onNuevo, id, placeholder = "Buscar paciente…", textoBuscar = "Nombre o documento", ninguno, abiertoInicial, ...aria
}: {
  pacientes: PacienteOpcion[];
  value: string;
  onChange: (id: string) => void;
  onNuevo?: () => void;
  id?: string;
  placeholder?: string;
  textoBuscar?: string;
  /** Etiqueta de un ítem que limpia la selección (opcional). */
  ninguno?: string;
  /** Abre la lista al montar (para flujos donde buscar es lo primero). */
  abiertoInicial?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [abierto, setAbierto] = useState(!!abiertoInicial);
  const boton = useRef<HTMLButtonElement>(null);
  const actual = pacientes.find((p) => p.id === value);
  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button ref={boton} id={id} type="button" variant="outline" role="combobox" aria-expanded={abierto} {...aria} className="w-full justify-between font-normal">
          <span className={cn("truncate", actual ? "capitalize" : "text-muted-foreground")}>
            {actual ? `${actual.nombre.toLowerCase()}${actual.documento ? ` · ${actual.documento}` : ""}` : placeholder}
          </span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-72 p-0" align="start" onCloseAutoFocus={(e) => { e.preventDefault(); boton.current?.focus(); }}>
        <Command>
          <CommandInput placeholder={textoBuscar} />
          <CommandList>
            <CommandEmpty>Sin resultados.</CommandEmpty>
            <CommandGroup>
              {ninguno && (
                <CommandItem value="__ninguno" onSelect={() => { onChange(""); setAbierto(false); }}>
                  <Check className={cn(!value ? "opacity-100" : "opacity-0")} /> {ninguno}
                </CommandItem>
              )}
              {pacientes.map((p) => (
                <CommandItem
                  key={p.id}
                  value={`${p.nombre} ${p.documento} ${p.id}`}
                  onSelect={() => { onChange(p.id); setAbierto(false); }}
                >
                  <Check className={cn(p.id === value ? "opacity-100" : "opacity-0")} />
                  <span className="capitalize">{p.nombre.toLowerCase()}</span>
                  {p.documento && <span className="ml-auto text-xs text-muted-foreground">{p.documento}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
            {onNuevo && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem onSelect={() => { setAbierto(false); onNuevo(); }}>
                    <UserPlus /> Crear paciente nuevo
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

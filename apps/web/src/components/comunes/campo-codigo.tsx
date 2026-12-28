"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Código de un solo uso en casillas. Hay un único campo real (transparente, encima): así funcionan pegar, el autollenado
 * del celular y los lectores de pantalla. Para vaciarlo, cambiar su `key`.
 */
export function CampoCodigo({ largo = 6, error, onCambio, onCompleto, className, ...props }: {
  id: string; name?: string; largo?: number; error?: boolean; autoFocus?: boolean; disabled?: boolean; "aria-describedby"?: string; className?: string;
  onCambio?: (codigo: string) => void; onCompleto?: (campo: HTMLInputElement) => void;
}) {
  const [codigo, setCodigo] = useState("");
  const alFinal = (e: React.SyntheticEvent<HTMLInputElement>) => e.currentTarget.setSelectionRange(largo, largo);
  return (
    <div className={cn("group relative w-full max-w-sm", error && "motion-safe:animate-[sacudir_320ms_ease-in-out]", className)}>
      <input
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern={`[0-9]{${largo}}`}
        title={`${largo} dígitos`}
        required
        value={codigo}
        aria-invalid={error || undefined}
        onFocus={alFinal}
        onClick={alFinal}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, "");
          // Con las casillas llenas, lo que se pega o escribe al final empieza un código nuevo (si no, se reenviaría el errado).
          const n = (codigo.length === largo && d.length > largo && d.startsWith(codigo) ? d.slice(largo) : d).slice(0, largo);
          setCodigo(n);
          onCambio?.(n);
          // Espera a que React pinte el valor: quien envía el formulario lee el campo ya completo.
          if (n.length === largo && n !== codigo && onCompleto) { const campo = e.currentTarget; requestAnimationFrame(() => onCompleto(campo)); }
        }}
        // Texto transparente y no opacity-0: con opacidad cero iOS no ofrece «Pegar».
        className="absolute inset-0 z-10 size-full cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent selection:text-transparent autofill:[-webkit-text-fill-color:transparent] autofill:[transition:background-color_99999s]"
      />
      <div aria-hidden className="flex gap-2">
        {Array.from({ length: largo }, (_, i) => (
          <span
            key={i}
            className={cn(
              "flex h-14 min-w-0 flex-1 items-center justify-center rounded-2xl border border-input bg-card text-2xl font-semibold tabular-nums shadow-xs transition-all duration-200",
              i === largo / 2 && "ml-2",
              codigo[i] && "border-primary/60",
              error && "border-destructive",
              i === Math.min(codigo.length, largo - 1) && "group-focus-within:border-ring group-focus-within:ring-3 group-focus-within:ring-ring/50 motion-safe:group-focus-within:-translate-y-0.5",
            )}
          >
            {codigo[i] ? <span className="surgir">{codigo[i]}</span> : i === codigo.length && <span className="hidden h-6 w-0.5 rounded-full bg-foreground group-focus-within:block motion-safe:animate-pulse" />}
          </span>
        ))}
      </div>
    </div>
  );
}

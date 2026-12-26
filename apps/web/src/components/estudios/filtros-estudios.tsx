"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentadoEnlaces } from "@/components/comunes/segmentado-enlaces";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Props = {
  tab: "todos" | "por-asignar"; q: string; modalidad: string; modalidades: string[]; porAsignar: number;
  estado: string; doctor: string; desde: string; hasta: string; doctores: { id: string; nombre: string }[] | null;
};

export function FiltrosEstudios({ tab, q, modalidad, modalidades, porAsignar, estado, doctor, desde, hasta, doctores }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const url = (cambios: Record<string, string>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(cambios)) v ? p.set(k, v) : p.delete(k);
    p.delete("pagina"); // otro filtro, otra lista: vuelve a la primera página
    return `${pathname}?${p}`;
  };
  const [cargando, iniciar] = useTransition();
  const ir = (cambios: Record<string, string>) => iniciar(() => router.push(url(cambios), { transitionTypes: ["filtro"] }));

  return (
    <div className="flex flex-wrap items-center gap-3 transition-opacity aria-busy:opacity-60 aria-busy:delay-150" aria-busy={cargando}>
      <SegmentadoEnlaces
        etiqueta="Estado"
        valor={estado || (tab === "por-asignar" ? "POR_ASIGNAR" : "")}
        opciones={[
          { valor: "", texto: "Todos", href: url({ estado: "", tab: "" }) },
          { valor: "POR_ASIGNAR", texto: `Sin paciente (${porAsignar})`, href: url({ estado: "POR_ASIGNAR", tab: "" }) },
          { valor: "ASIGNADO", texto: "Asignados", href: url({ estado: "ASIGNADO", tab: "" }) },
          { valor: "PUBLICADO", texto: "Listos para entregar", href: url({ estado: "PUBLICADO", tab: "" }) },
        ]}
      />
      <form
        className="relative min-w-56 flex-1 sm:max-w-xs"
        onSubmit={(e) => {
          e.preventDefault();
          ir({ q: String(new FormData(e.currentTarget).get("q") ?? "").trim() });
        }}
      >
        <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
        <Input name="q" defaultValue={q} placeholder="Paciente o documento" aria-label="Buscar estudios" className="pl-8" />
      </form>
      <Select value={modalidad || "todas"} onValueChange={(v) => ir({ modalidad: v === "todas" ? "" : v })}>
        <SelectTrigger className="w-40" aria-label="Filtrar por modalidad"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todas">Todas las modalidades</SelectItem>
          {modalidades.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
        </SelectContent>
      </Select>
      {doctores && (
        <Select value={doctor || "todos"} onValueChange={(v) => ir({ doctor: v === "todos" ? "" : v })}>
          <SelectTrigger className="w-48" aria-label="Filtrar por doctor remitente"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los doctores</SelectItem>
            {doctores.map((d) => <SelectItem key={d.id} value={d.id}>{d.nombre}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
      <div className="flex items-center gap-2">
        <Input type="date" defaultValue={desde} max={hasta || undefined} aria-label="Fecha desde" className="w-40" onChange={(e) => ir({ desde: e.target.value })} />
        <span className="text-sm text-muted-foreground">a</span>
        <Input type="date" defaultValue={hasta} min={desde || undefined} aria-label="Fecha hasta" className="w-40" onChange={(e) => ir({ hasta: e.target.value })} />
      </div>
      {(q || modalidad || estado || doctor || desde || hasta) && <Button asChild variant="ghost" size="sm"><Link href={url({ q: "", modalidad: "", estado: "", doctor: "", desde: "", hasta: "" })} transitionTypes={["filtro"]}>Limpiar filtros</Link></Button>}
    </div>
  );
}

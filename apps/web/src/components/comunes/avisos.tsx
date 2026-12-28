"use client";

import { Bell, BellRing, CalendarClock, MessageCircle, UserCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Aviso, Avisos } from "@/lib/avisos";
import { cn } from "@/lib/utils";

const Contexto = createContext<Avisos>({ contadores: {}, avisos: [] });
export const useAvisos = () => useContext(Contexto);

/** Reparte los pendientes al menú y a la campana, y los refresca al navegar, al volver a la pestaña y cada minuto. */
export function ProveedorAvisos({ inicial, activo, children }: { inicial: Avisos; activo: boolean; children: React.ReactNode }) {
  const [datos, setDatos] = useState(inicial);
  // router.refresh() trae datos nuevos del servidor (p. ej. tras marcar una llegada).
  const [previo, setPrevio] = useState(inicial);
  if (previo !== inicial) { setPrevio(inicial); setDatos(inicial); }
  const montado = useRef(false);
  const pathname = usePathname();
  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    const pedir = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch("/api/avisos", { redirect: "manual" });
        // Una sesión vencida redirige al ingreso: no se sigue y se conserva lo último que se vio.
        if (vigente && r.ok) setDatos(await r.json());
      } catch { /* sin conexión: se conserva lo último */ }
    };
    if (montado.current) void pedir(); // la primera vez ya vienen del servidor
    montado.current = true;
    const t = setInterval(pedir, 60_000);
    document.addEventListener("visibilitychange", pedir);
    return () => { vigente = false; clearInterval(t); document.removeEventListener("visibilitychange", pedir); };
  }, [pathname, activo]);
  return <Contexto value={datos}>{children}</Contexto>;
}

// shortcut: lo ya visto se recuerda por navegador, no por usuario; pasar a una tabla cuando los avisos lleguen al celular.
const CLAVE = "dv:avisos-vistos";
const leer = () => { try { return localStorage.getItem(CLAVE) ?? ""; } catch { return ""; } };
const suscribir = (cb: () => void) => {
  window.addEventListener(CLAVE, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(CLAVE, cb); window.removeEventListener("storage", cb); };
};
const ESTILO = {
  llego: { icono: UserCheck, tono: "tono-aqua" }, confirmar: { icono: CalendarClock, tono: "tono-ambar" }, lead: { icono: MessageCircle, tono: "tono-lila" },
} as const satisfies Record<Aviso["tipo"], object>;

export function CampanaAvisos() {
  const { avisos } = useAvisos();
  const [abierto, setAbierto] = useState(false);
  const vistos = useSyncExternalStore(suscribir, leer, () => null);
  const nuevos = vistos === null ? 0 : avisos.filter((a) => !vistos.split(" ").includes(a.id)).length;
  const alternar = (o: boolean) => {
    setAbierto(o);
    if (o) return;
    try { localStorage.setItem(CLAVE, avisos.map((a) => a.id).join(" ")); } catch { /* sin almacenamiento: siguen como nuevos */ }
    window.dispatchEvent(new Event(CLAVE));
  };
  return (
    <Popover open={abierto} onOpenChange={alternar}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="relative bg-card/60 shadow-xs hover:bg-card" aria-label={nuevos ? `Avisos, ${nuevos} sin ver` : "Avisos"}>
          {nuevos ? <BellRing className="size-4.5" /> : <Bell className="size-4.5" />}
          {nuevos > 0 && <span key={nuevos} className="surgir absolute top-2 right-2 size-2.5 rounded-full bg-marca-coral ring-2 ring-card" aria-hidden />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={10} className="w-[min(23rem,calc(100vw-1.5rem))] rounded-3xl p-3">
        <h2 className="px-2 pt-1 text-base font-semibold">Avisos</h2>
        {avisos.length === 0 ? (
          <EstadoVacio icono={Bell} titulo="Todo al día" descripcion="Aquí verás quién llegó, las citas sin confirmar y los leads por responder." className="py-6" />
        ) : (
          <ul className="max-h-[60svh] overflow-y-auto">
            {avisos.map((a, i) => {
              const { icono: Icono, tono } = ESTILO[a.tipo];
              return (
                <li key={a.id} className="surgir" style={{ animationDelay: `${Math.min(i, 6) * 35}ms` }}>
                  <Link href={a.href} onClick={() => alternar(false)} className="flex min-h-14 items-center gap-3 rounded-2xl p-2 text-sm outline-none transition-colors hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring">
                    <span className={cn("tono flex size-10 shrink-0 items-center justify-center rounded-full", tono)}><Icono className="size-4.5" aria-hidden /></span>
                    <span className="min-w-0"><span className="block font-medium">{a.titulo}</span><span className="block truncate text-xs text-muted-foreground">{a.detalle}</span></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

import { versionApp } from "@/lib/version";

/** Pie discreto con la versión desplegada, visible antes de iniciar sesión (componente de servidor: lee el entorno en ejecución). */
export function PieVersion() {
  const v = versionApp();
  return (
    <p data-version className="pointer-events-none fixed inset-x-0 bottom-2 text-center text-[10px] text-muted-foreground lg:left-1/2" aria-hidden>{v.version} · {v.sha}</p>
  );
}

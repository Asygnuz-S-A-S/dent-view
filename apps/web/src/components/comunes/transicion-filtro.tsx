import { ViewTransition, type ReactNode } from "react";

/** Fundido de la lista al cambiar filtros o página (tipo "filtro"). Recibe un solo elemento y debe quedar montado entre cambios. */
export function TransicionFiltro({ children }: { children: ReactNode }) {
  return <ViewTransition default="none" update={{ filtro: "vt-fundido", default: "none" }}>{children}</ViewTransition>;
}

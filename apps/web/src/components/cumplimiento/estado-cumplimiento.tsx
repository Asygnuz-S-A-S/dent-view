import { CircleCheck, CircleDashed, CircleMinus, Clock, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ETIQUETA_ESTADO, type EstadoCumplimiento } from "@/lib/cumplimiento";

const ESTILO = {
  AL_DIA: { variante: "success", Icono: CircleCheck },
  POR_VENCER: { variante: "warning", Icono: Clock },
  VENCIDO: { variante: "danger", Icono: TriangleAlert },
  FALTA_CONFIGURAR: { variante: "info", Icono: CircleDashed },
  NO_APLICA: { variante: "secondary", Icono: CircleMinus },
} as const;

/** El estado se dice con texto e ícono, nunca solo con color. */
export function EstadoCumplimientoBadge({ estado }: { estado: EstadoCumplimiento }) {
  const { variante, Icono } = ESTILO[estado];
  return <Badge variant={variante} className="h-6 px-2.5"><Icono aria-hidden />{ETIQUETA_ESTADO[estado]}</Badge>;
}

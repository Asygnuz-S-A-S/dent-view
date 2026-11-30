import type { MetadataRoute } from "next";
import { RUTAS_PUBLICAS, urlSitio } from "@/lib/rutas-publicas";

// La raíz sale sin barra final: https://dominio
export const dynamic = "force-dynamic"; // el dominio sale de BETTER_AUTH_URL en ejecución, no del build
export default function sitemap(): MetadataRoute.Sitemap {
  return RUTAS_PUBLICAS.map((r) => ({ url: urlSitio() + (r === "/" ? "" : r) }));
}

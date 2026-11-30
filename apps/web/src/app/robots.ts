import type { MetadataRoute } from "next";
import { reglasRobots, urlSitio } from "@/lib/rutas-publicas";

export const dynamic = "force-dynamic"; // el dominio sale de BETTER_AUTH_URL en ejecución, no del build
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: reglasRobots(), disallow: "/" }, sitemap: `${urlSitio()}/sitemap.xml` };
}

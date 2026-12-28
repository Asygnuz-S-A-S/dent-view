import { rutaSolucion, SOLUCIONES } from "./soluciones";

// PÁGINAS indexables: las comparten robots.txt y sitemap.xml. Todo lo demás es privado (noindex por defecto en el layout raíz).
// /privacidad se rastrea (para que Google lea su noindex) pero no se lista en el sitemap hasta tener los datos del responsable.
export const RUTAS_PUBLICAS = ["/", "/demo", ...SOLUCIONES.map(rutaSolucion)] as const;
export const RUTAS_RASTREABLES = [...RUTAS_PUBLICAS, "/privacidad"] as const;

// RECURSOS estáticos que el rastreador debe poder leer para renderizar la landing y su og.png (no son páginas).
export const RECURSOS_ESTATICOS = ["/_next/static/", "/marca/", "/favicon.ico", "/favicon.svg", "/apple-touch-icon.png", "/site.webmanifest", "/llms.txt"] as const;

/** Dominio vigente (el mismo que usa Better Auth), sin barra final. */
export const urlSitio = () => (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** En robots.txt las reglas son prefijos: la raíz va como "/$" para no abrir todo el sitio. */
export const reglasRobots = () => [...RUTAS_RASTREABLES.map((r) => (r === "/" ? "/$" : r)), ...RECURSOS_ESTATICOS];

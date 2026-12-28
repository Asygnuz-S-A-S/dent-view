import { urlSitio } from "@/lib/rutas-publicas";
import { DEFINICION, PREGUNTAS, rutaSolucion, SOLUCIONES } from "@/lib/soluciones";

export const dynamic = "force-dynamic"; // el dominio sale de BETTER_AUTH_URL en ejecución, no del build

/** Resumen del producto en texto para asistentes de IA (llmstxt.org): el mismo contenido de las páginas públicas. */
export function GET() {
  const sitio = urlSitio();
  const texto = [
    "# Mesial Hub", `> ${DEFINICION}`,
    "## Soluciones", SOLUCIONES.map((s) => `- [${s.titulo}](${sitio}${rutaSolucion(s)}): ${s.descripcion}`).join("\n"),
    "## Preguntas frecuentes", PREGUNTAS.map(([q, a]) => `### ${q}\n${a}`).join("\n\n"),
    "## Contacto", `- [Solicitar una demo](${sitio}/demo)`,
  ].join("\n\n");
  return new Response(`${texto}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

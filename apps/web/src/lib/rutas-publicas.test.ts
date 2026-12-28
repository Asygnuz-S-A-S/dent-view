import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RECURSOS_ESTATICOS, RUTAS_PUBLICAS, RUTAS_RASTREABLES, reglasRobots } from "./rutas-publicas";
import { rutaSolucion, SOLUCIONES } from "./soluciones";

const app = path.join(__dirname, "..", "app");

describe("rutas públicas", () => {
  it("la raíz sale como /$ en robots (no abre todo el sitio)", () => {
    expect(reglasRobots()).toEqual(["/$", "/demo", ...SOLUCIONES.map(rutaSolucion), "/privacidad", ...RECURSOS_ESTATICOS]);
    expect(reglasRobots()).not.toContain("/");
  });
  it("páginas y recursos estáticos se distinguen; /privacidad se rastrea pero no va al sitemap", () => {
    expect(RUTAS_PUBLICAS).toEqual(["/", "/demo", ...SOLUCIONES.map(rutaSolucion)]);
    expect(RUTAS_RASTREABLES).toContain("/privacidad");
    for (const r of RECURSOS_ESTATICOS) expect(RUTAS_RASTREABLES as readonly string[]).not.toContain(r);
    expect(RECURSOS_ESTATICOS).toEqual(expect.arrayContaining(["/_next/static/", "/marca/"]));
  });
  it("ninguna ruta de (app) es pública", () => {
    const privadas = fs.readdirSync(path.join(app, "(app)")).map((d) => `/${d}`);
    for (const r of RUTAS_PUBLICAS) expect(privadas).not.toContain(r);
  });
  it("los archivos de (publico) y sus componentes no tocan base de datos ni sesión", () => {
    const archivos: string[] = [];
    const recorrer = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? recorrer(path.join(d, e.name)) : archivos.push(path.join(d, e.name))));
    recorrer(path.join(app, "(publico)"));
    recorrer(path.join(app, "..", "components", "publico"));
    expect(archivos.length).toBeGreaterThan(0);
    // Excepción única: la solicitud de demo escribe en SolicitudDemo (tabla de plataforma, sin organizationId ni lectura de sesión).
    for (const f of archivos.filter((f) => !f.endsWith(path.join("demo", "actions.ts")))) expect(fs.readFileSync(f, "utf8"), f).not.toMatch(/@dent-view\/db|prisma|lib\/sesion/);
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { temaMarca } from "./marca";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
const bloque = (sel: string) => css.match(new RegExp(`^${sel.replace(".", "\\.")} \\{([\\s\\S]*?)^\\}`, "m"))![1];
const claro = bloque(":root");
const oscuro = { ...parse(claro), ...parse(bloque(".dark")) };

function parse(b: string) {
  const o: Record<string, string> = {};
  for (const m of b.matchAll(/--([\w-]+):\s*([^;]+);/g)) o[m[1]] = m[2].replace(/\/\*.*?\*\//g, "").trim();
  return o;
}
type RGB = [number, number, number];
function oklch(v: string): { rgb: RGB; a: number } {
  const m = v.match(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+)(%)?)?\)/)!;
  const [L, C, h] = [+m[1], +m[2], (+m[3] * Math.PI) / 180];
  const a = m[4] === undefined ? 1 : m[5] ? +m[4] / 100 : +m[4];
  return { rgb: deOklab(L, C * Math.cos(h), C * Math.sin(h)), a };
}
function deOklab(L: number, A: number, B: number): RGB {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const mm = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
  ];
  return lin.map((x) => Math.min(1, Math.max(0, x))) as RGB;
}
// color-mix(in oklab, var(--x) N%, oklch(...)) con alfa premultiplicado, como lo calcula el navegador.
function mezclaOklab(t: Record<string, string>, v: string): { rgb: RGB; a: number } | null {
  const m = v.match(/^color-mix\(in oklab, var\(--([\w-]+)\) ([\d.]+)%, (oklch\(.*\))\)$/);
  if (!m) return null;
  const p = +m[2] / 100, x = plano(t, m[1]), y = oklch(m[3]);
  const a = x.a * p + y.a * (1 - p);
  const lx = aOklab(x.rgb), ly = aOklab(y.rgb);
  return { rgb: deOklab(...(lx.map((c, i) => (c * x.a * p + ly[i] * y.a * (1 - p)) / a) as RGB)), a };
}
function plano(t: Record<string, string>, nombre: string): { rgb: RGB; a: number } {
  let v = t[nombre];
  while (v.startsWith("var(")) v = t[v.slice(6, -1)];
  if (v.startsWith("#")) return { rgb: [1, 3, 5].map((i) => lineal(parseInt(v.slice(i, i + 2), 16) / 255)) as RGB, a: 1 };
  return mezclaOklab(t, v) ?? oklch(v);
}
const lineal = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
function aOklab([r, g, b]: RGB): RGB {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
// Colores en luz lineal; el alfa se mezcla sobre `base`.
function color(t: Record<string, string>, nombre: string, base?: RGB): RGB {
  const { rgb, a } = plano(t, nombre);
  const b = base ?? [0, 0, 0];
  // El navegador mezcla el alfa en sRGB codificado, no en luz lineal.
  const enc = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  return rgb.map((x, i) => lineal(enc(x) * a + enc(b[i]) * (1 - a))) as RGB;
}
const lum = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const ratio = (a: RGB, b: RGB) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const temas = { claro: parse(claro), oscuro } as const;
for (const [nombre, t] of Object.entries(temas)) {
  describe(`contraste ${nombre}`, () => {
    const bg = color(t, "background");
    const card = color(t, "card");
    const par = (fg: string, sobre: RGB, min: number, base: RGB = sobre) =>
      expect(ratio(color(t, fg, base), sobre)).toBeGreaterThanOrEqual(min);
    it("texto normal", () => {
      par("foreground", bg, 4.5);
      par("foreground", card, 4.5);
      par("primary-foreground", color(t, "primary"), 4.5);
      par("sidebar-foreground", color(t, "sidebar"), 4.5);
    });
    it("texto atenuado", () => {
      par("muted-foreground", card, 4.5);
      par("muted-foreground", bg, 4.5);
      par("muted-foreground", color(t, "muted"), 4.5);
    });
    it("borde de input y anillo de foco >= 3:1", () => {
      par("input", card, 3);
      par("input", bg, 3);
      par("ring", card, 3);
      par("ring", bg, 3);
      par("sidebar-ring", color(t, "sidebar"), 3);
    });
    it("tipo de centro (info): tinta sobre suave en AA", () => {
      par("info-ink", color(t, "info-soft"), 4.5);
    });
    it("marca: coral con texto tinta; coral como texto solo donde pasa AA", () => {
      par("marca-coral-ink", color(t, "marca-coral"), 4.5);
      if (nombre === "claro") {
        par("marca-coral-texto", bg, 4.5);
        par("marca-coral-texto", card, 4.5);
        // El coral puro no sirve de anillo ni de texto sobre fondos claros.
        expect(ratio(color(t, "marca-coral"), card)).toBeLessThan(3);
      } else {
        par("marca-coral", bg, 4.5);
        par("marca-coral", card, 4.5);
      }
    });
    it("texto sobre vidrio mezclado con blanco, negro y coral", () => {
      for (const fondo of [[1, 1, 1], [0, 0, 0], color(t, "marca-coral")] as RGB[]) {
        const v = color(t, "vidrio-tinte", fondo);
        for (const fg of ["foreground", "popover-foreground", "muted-foreground", "sidebar-foreground"]) par(fg, v, 4.5);
      }
    });
    it("vidrio con color de centro extremo (blanco y negro)", () => {
      for (const hex of ["#ffffff", "#000000"]) {
        const tema = temaMarca(hex);
        const marcado = { ...t, primary: (nombre === "claro" ? tema.claro : tema.oscuro).primario };
        for (const fondo of [[1, 1, 1], [0, 0, 0]] as RGB[]) {
          const v = color(marcado, "vidrio-tinte", fondo);
          for (const fg of ["foreground", "popover-foreground", "muted-foreground"]) par(fg, v, 4.5);
        }
      }
    });
    it("vidrio con alfa >= 90 % (translúcido)", () => {
      const { a } = plano(t, "vidrio-tinte");
      expect(a).toBeCloseTo(0.904, 3); // 4 % opaco + 96 % al 90 %: también prueba que se leyó el color-mix
    });
    it("item activo del menu: texto y icono sobre la pastilla", () => {
      const pill = color(t, "sidebar-accent");
      par("sidebar-accent-foreground", pill, 4.5);
      par("sidebar-primary", pill, 3);
    });
  });
}
it("oscuro: la tarjeta se distingue del fondo por luminosidad", () => {
  expect(lum(color(oscuro, "card")) - lum(color(oscuro, "background"))).toBeGreaterThanOrEqual(0.004);
});

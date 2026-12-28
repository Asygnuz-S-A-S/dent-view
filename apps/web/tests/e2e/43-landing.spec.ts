import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { authFile } from "./helpers";

const SIN_SESION = { cookies: [], origins: [] };
const IDS = ["problema", "para-quien", "modulos", "red", "cumplimiento", "seguridad", "preguntas"];
const CAPTURAS = "public/marca/capturas";
const SOLUCIONES = ["radiologia-oral", "clinica-odontologica", "odontologo-particular", "laboratorio-dental", "visor-dicom-dental"].map((s) => `/software/${s}`);
const PRIVADAS = ["/inicio", "/pacientes", "/planes", "/plataforma", "/estudios", "/ingesta"];

test.describe("landing sin sesión", () => {
  test.use({ storageState: SIN_SESION });

  test("/ responde 200 (sin redirección); /privacidad, robots y sitemap también", async ({ request }) => {
    for (const r of ["/", "/demo", "/privacidad", "/robots.txt", "/sitemap.xml"]) {
      expect((await request.get(r, { maxRedirects: 0 })).status(), r).toBe(200);
    }
  });

  test("las rutas privadas siguen cerradas", async ({ page, request }) => {
    for (const r of PRIVADAS) {
      const res = await request.get(r, { maxRedirects: 0 });
      expect([307, 308], r).toContain(res.status());
      expect(res.headers().location, r).toContain("/ingresar");
      await page.goto(r);
      await expect(page, r).toHaveURL(/\/ingresar/);
    }
  });

  test("un h1, los h2 de las secciones, pie y ningún h3 antes del primer h2", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    for (const id of IDS) await expect(page.locator(`section#${id} h2`), id).toHaveCount(1);
    await expect(page.locator("footer")).toBeVisible();
    const orden = await page.locator("h2, h3").evaluateAll((hs) => hs.map((h) => h.tagName));
    expect(orden[0]).toBe("H2");
  });

  test("las anclas de la barra llevan a su sección sin quedar tapadas", async ({ page }) => {
    await page.goto("/");
    const barra = page.locator("header");
    for (const a of await barra.locator("nav a").all()) {
      const id = (await a.getAttribute("href"))!.replace("/#", "");
      await a.click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect.poll(async () => page.locator(`#${id} h2`).evaluate((h) => h.getBoundingClientRect().top)).toBeGreaterThanOrEqual((await barra.boundingBox())!.height - 1);
    }
  });

  test("anclas en móvil: fila propia que no es fija y no queda tapada por la barra de 56 px", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, storageState: SIN_SESION });
    const page = await ctx.newPage();
    await page.goto("/");
    const barra = page.locator("header");
    expect((await barra.boundingBox())!.height).toBeLessThanOrEqual(56);
    const nav = page.getByRole("navigation", { name: "Secciones (móvil)" });
    expect(await nav.evaluate((n) => getComputedStyle(n).position)).not.toBe("sticky");
    for (const a of await nav.locator("a").all()) {
      const id = (await a.getAttribute("href"))!.replace("/#", "");
      await a.click();
      await expect.poll(async () => page.locator(`#${id} h2`).evaluate((h) => h.getBoundingClientRect().top)).toBeGreaterThanOrEqual(55);
    }
    await ctx.close();
  });

  test("CTA a /demo, Ingresar a /ingresar", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("header").getByRole("link", { name: "Solicita una demo" })).toHaveAttribute("href", "/demo");
    await page.locator("header").getByRole("link", { name: "Solicita una demo" }).click();
    await expect(page).toHaveURL(/\/demo$/);
    await expect(page.locator("h1")).toHaveText("Habla con nosotros");
    await page.goto("/");
    await expect(page.locator("header").getByRole("link", { name: "Ingresar" })).toHaveAttribute("href", "/ingresar");
  });

  test("redacción de cumplimiento y datos ficticios", async ({ page }) => {
    await page.goto("/");
    const texto = await page.locator("body").innerText();
    expect(texto).not.toMatch(/\b(cumple|certificad[oa]s?|garantiza)\b/i);
    expect(texto).toContain("listo para activar con tus credenciales");
    expect(texto).not.toMatch(/Qa |Radex/);
  });

  test("robots.txt y sitemap.xml exactos: páginas aparte de recursos estáticos", async ({ request }) => {
    const robots = (await (await request.get("/robots.txt")).text()).split("\n").map((l) => l.trim()).filter(Boolean);
    const allow = robots.filter((l) => l.startsWith("Allow: ")).map((l) => l.slice(7));
    const recursos = allow.filter((r) => /^\/(_next\/|marca\/|favicon|apple-touch|site\.webmanifest|llms\.txt)/.test(r));
    expect(allow.filter((r) => !recursos.includes(r))).toEqual(["/$", "/demo", ...SOLUCIONES, "/privacidad"]); // páginas
    expect(recursos).toEqual(["/_next/static/", "/marca/", "/favicon.ico", "/favicon.svg", "/apple-touch-icon.png", "/site.webmanifest", "/llms.txt"]);
    expect(robots).toContain("Disallow: /");
    const sitemap = robots.find((l) => l.startsWith("Sitemap: "))!;
    expect(sitemap).toMatch(/^Sitemap: https?:\/\/.+\/sitemap\.xml$/);
    const origen = sitemap.replace("Sitemap: ", "").replace(/\/sitemap\.xml$/, "");
    const locs = [...(await (await request.get("/sitemap.xml")).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual([origen, `${origen}/demo`, ...SOLUCIONES.map((r) => origen + r)]); // /privacidad: noindex y fuera del sitemap mientras falten los datos del responsable
  });

  test("canonical y og:image usan el origen de la línea Sitemap de robots.txt", async ({ page, request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    const origen = robots.match(/^Sitemap: (.+)\/sitemap\.xml$/m)![1];
    for (const r of ["/", "/demo", SOLUCIONES[1], "/privacidad"]) {
      await page.goto(r);
      const canon = (await page.locator("link[rel=canonical]").getAttribute("href"))!;
      expect(r === "/" ? [origen, `${origen}/`] : [`${origen}${r}`], r).toContain(canon);
      const og = (await page.locator('meta[property="og:image"]').getAttribute("content"))!;
      expect(og, r).toMatch(new RegExp(`^${origen.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}.*/marca/og\\.png$`));
    }
  });

  test("páginas de solución: título, descripción, h1 y datos estructurados propios; slug desconocido da 404", async ({ page, request }) => {
    const vistos = new Set<string>();
    for (const r of ["/", ...SOLUCIONES]) {
      await page.goto(r);
      await expect(page.locator("h1"), r).toHaveCount(1);
      const descripcion = (await page.locator('meta[name="description"]').getAttribute("content"))!;
      expect(descripcion.length, r).toBeLessThanOrEqual(175);
      vistos.add(await page.title()).add(descripcion).add(await page.locator("h1").innerText());
      const grafo = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)["@graph"] as { "@type": string; mainEntity?: { name: string }[] }[];
      // Cada pregunta marcada también se lee en la página.
      const preguntas = grafo.find((n) => n["@type"] === "FAQPage")!.mainEntity!.map((q) => q.name);
      expect(preguntas, r).toEqual((await page.locator("#preguntas summary").allInnerTexts()).map((t) => t.replace(/\s*\+\s*$/, "").trim()));
      expect(grafo.some((n) => n["@type"] === (r === "/" ? "SoftwareApplication" : "BreadcrumbList")), r).toBe(true);
    }
    expect(vistos.size).toBe(18); // 6 páginas x título, descripción y h1, sin repetir
    expect((await request.get("/software/no-existe")).status()).toBe(404);
    const llms = await (await request.get("/llms.txt")).text();
    for (const r of SOLUCIONES) expect(llms).toContain(r);
  });

  test("el contenido deja margen a los lados en cualquier ancho", async ({ page }) => {
    for (const [ancho, margen] of [[390, 20], [768, 32], [1152, 48], [1440, 64]]) {
      await page.setViewportSize({ width: ancho, height: 900 });
      await page.goto("/");
      for (const id of IDS) {
        const x = (await page.locator(`section#${id} h2`).boundingBox())!.x;
        expect(x, `${id} a ${ancho}px`).toBeGreaterThanOrEqual(margen);
      }
    }
  });

  test("768 px: el CTA de la barra queda en una sola línea (44 px) y las anclas pasan a la fila móvil", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 768, height: 900 }, storageState: SIN_SESION });
    const page = await ctx.newPage();
    await page.goto("/");
    expect((await page.locator("header").getByRole("link", { name: "Solicita una demo" }).boundingBox())!.height).toBe(44);
    await expect(page.getByRole("navigation", { name: "Secciones (móvil)" })).toBeVisible();
    await ctx.close();
  });

  test("indexación: privado y /privacidad con noindex, / y /demo sin noindex", async ({ page }) => {
    const robots = async (r: string) => { await page.goto(r); return page.locator('meta[name="robots"]').getAttribute("content"); };
    for (const r of ["/ingresar", "/privacidad"]) expect(await robots(r), r).toContain("noindex");
    for (const r of ["/", "/demo"]) expect(await robots(r), r).not.toContain("noindex");
  });

  test("capturas reales: cada captura (archivo grande) pesa de 8 KB a 150 KB (portada 200 KB); og.png 1200x630 y <= 300 KB", async ({ request }) => {
    const archivos = fs.readdirSync(CAPTURAS).filter((f) => /\.(avif|webp)$/.test(f));
    expect(archivos.length).toBe(44); // 11 capturas x 2 anchos x 2 formatos
    for (const f of archivos) {
      const b = fs.statSync(`${CAPTURAS}/${f}`).size;
      expect(b, f).toBeGreaterThan(/-(960|480)\./.test(f) ? 8 * 1024 : 3 * 1024); // un marcador de posición pesaba 1.6-2.6 KB
      expect(b, f).toBeLessThanOrEqual((f.startsWith("portada") ? 200 : 150) * 1024);
    }
    const og = fs.readFileSync("public/marca/og.png");
    expect(og.length).toBeLessThanOrEqual(300 * 1024);
    expect([og.readUInt32BE(16), og.readUInt32BE(20)]).toEqual([1200, 630]);
    expect((await request.get("/marca/og.png")).status()).toBe(200);
  });

  test("imágenes con dimensiones; solo la portada sin lazy", async ({ page }) => {
    await page.goto("/");
    const imgs = await page.locator("main img").evaluateAll((l) => l.map((i) => ({ w: i.getAttribute("width"), h: i.getAttribute("height"), lazy: i.getAttribute("loading"), portada: !!i.closest("section")?.querySelector("h1") })));
    for (const i of imgs) { expect(i.w).toBeTruthy(); expect(i.h).toBeTruthy(); if (!i.portada) expect(i.lazy).toBe("lazy"); else expect(i.lazy).not.toBe("lazy"); }
  });

  for (const ruta of ["/", "/demo", SOLUCIONES[4], "/privacidad"]) {
    test(`sin errores de consola ni recursos externos en ${ruta}`, async ({ page, baseURL }) => {
      const errores: string[] = [];
      page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); }); // cualquier error de consola (CSP, 404, etc.)
      page.on("pageerror", (e) => errores.push(e.message));
      page.on("requestfailed", (r) => errores.push(`falló ${r.url()}`));
      const externas: string[] = [];
      page.on("request", (r) => { if (!r.url().startsWith(baseURL!) && !r.url().startsWith("data:")) externas.push(r.url()); });
      await page.goto(ruta);
      await page.waitForLoadState("load");
      expect(errores).toEqual([]);
      expect(externas).toEqual([]);
    });
  }

  test("390 px: sin scroll horizontal, objetivos de 44 px y transferencia <= 1.2 MB", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, storageState: SIN_SESION });
    const page = await ctx.newPage();
    let bytes = 0;
    page.on("response", async (r) => { bytes += (await r.body().catch(() => Buffer.alloc(0))).length; });
    await page.goto("/");
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); } });
    await page.waitForLoadState("load");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    for (const n of [/Solicita/, "Ingresar"]) expect((await page.locator("header").getByRole("link", { name: n }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(bytes).toBeLessThanOrEqual(1.2 * 1024 * 1024);
    await ctx.close();
  });

  test("FAQ operable con teclado", async ({ page }) => {
    await page.goto("/");
    const resumen = page.locator("#preguntas summary").first();
    await resumen.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#preguntas details").first()).toHaveAttribute("open", "");
    await page.keyboard.press("Enter");
    await expect(page.locator("#preguntas details").first()).not.toHaveAttribute("open", "");
  });

  for (const esquema of ["light", "dark"] as const) {
    for (const ruta of ["/", SOLUCIONES[0], "/privacidad"]) {
      test(`axe sin violaciones serias en ${ruta} (${esquema})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: esquema });
        await page.goto(ruta);
        const graves = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(graves.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
      });
    }
  }

  test("reduced-transparency: barra sólida; reduced-motion: sin animaciones", async ({ page }) => {
    await page.goto("/");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
    expect(await page.locator("header").evaluate((h) => getComputedStyle(h).backdropFilter)).toBe("none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const anim = await page.locator("section").first().evaluate((s) => [s, ...s.querySelectorAll("*")].map((e) => getComputedStyle(e)).filter((c) => c.animationName !== "none" && parseFloat(c.animationDuration) > 0.00001));
    expect(anim).toEqual([]);
  });
});

test.describe("landing con sesión", () => {
  for (const rol of ["admin", "admin2", "doctor", "superadmin", "qa-recepcion", "qa-especialista", "qa-esp-odonto", "qa-rec-lab", "qa-doctor2"] as const) {
    test.describe(rol, () => {
      test.use({ storageState: `tests/e2e/.auth/${rol}.json` });
      test("/ muestra Ir a mi centro", async ({ page }) => {
        await page.goto("/");
        const enlace = page.locator("header").getByRole("link", { name: "Ir a mi centro" });
        await expect(enlace).toHaveAttribute("href", "/inicio");
        await expect(page.locator("header").getByRole("link", { name: "Ingresar", exact: true })).toHaveCount(0);
        await enlace.click();
        await expect(page).toHaveURL(rol === "superadmin" ? /\/plataforma/ : /\/inicio$/);
      });
    });
  }

  test.describe("admin", () => {
    test.use({ storageState: authFile("admin") });
    test("/inicio lleva noindex", async ({ page }: { page: Page }) => {
      await page.goto("/inicio");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    });
  });
});

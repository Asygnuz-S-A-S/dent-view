import { expect, test, type Page } from "@playwright/test";
import { authFile } from "./helpers";
import { sesionQa, sql } from "./qa-usuarios";

// Tablero de cumplimiento (L4). Datos propios con prefijo E2E-, borrados antes y después; el tipo del centro 2 se restaura.
test.describe.configure({ mode: "serial" });
const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:8080";
const ORG = `(SELECT id FROM "Organization" WHERE slug='radex-demo')`;
const ORG2 = `(SELECT id FROM "Organization" WHERE slug='radex-2-demo')`;
const limpiar = () => sql(`delete from "ObligacionCentro" where numero like 'E2E-%';`);
const idDe = (numero: string) => sql(`select id from "ObligacionCentro" where numero='${numero}';`);
const venceEn = () => sql(`select "fechaVencimiento"::text from "ObligacionCentro" where numero='E2E-LIC-1';`);

/** Hoy en Bogotá + n días, como YYYY-MM-DD. */
function diaMas(n: number) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  return new Date(Date.parse(hoy) + n * 86_400_000).toISOString().slice(0, 10);
}
const fila = (page: Page, texto: string | RegExp) => page.getByRole("listitem").filter({ hasText: texto });

test.beforeAll(() => { try { limpiar(); } catch { /* sin docker */ } });
test.afterAll(() => { try { limpiar(); } catch { /* sin docker */ } });

test.describe("admin del centro 1", () => {
  test.use({ storageState: authFile("admin") });

  test("ve todas las obligaciones con norma, estado y acción", async ({ page }) => {
    const r = await page.goto("/cumplimiento");
    expect(r?.status()).toBe(200);
    for (const norma of ["Res. 1888 de 2025", "Res. 482 de 2018", "Res. 3100 de 2019", "Res. 1995 de 1999", "Ley 1581 de 2012"]) await expect(page.getByText(norma).first()).toBeVisible();
    await expect(fila(page, "RDA / IHCE")).toContainText("credenciales");
    await expect(fila(page, "RDA / IHCE")).toContainText("Exportable y validado localmente");
    await expect(fila(page, "Validación en el MUV")).toContainText("credenciales");
    await expect(page.locator("body")).not.toContainText(/\bcumple\b/i);
    // Toda fila en "Pendiente" lleva enlace o botón.
    for (const f of await page.locator("li", { hasText: "Pendiente" }).all()) await expect(f.getByRole("link").or(f.getByRole("button")).first()).toBeVisible();
    await expect(page.locator("body")).not.toContainText("M3");
    for (const href of await page.getByRole("link", { name: "Resolver" }).evaluateAll((as) => as.map((a) => a.getAttribute("href")))) expect(href).toMatch(/^\//);
  });

  test("registra una licencia a 20 días con el teclado: Por vencer y aviso en el inicio", async ({ page }) => {
    await page.goto("/cumplimiento");
    const boton = fila(page, "Licencia de rayos X").getByRole("button", { name: "Registrar" });
    await boton.focus();
    await page.keyboard.press("Enter");
    const hoja = page.getByRole("dialog");
    await expect(hoja.getByRole("heading", { name: "Registrar obligación" })).toBeVisible();
    await hoja.getByLabel("Número").fill("E2E-LIC-1");
    await hoja.getByRole("radio", { name: "II" }).click();
    await hoja.getByLabel("Vencimiento").fill(diaMas(20));
    await hoja.getByRole("button", { name: "Guardar" }).click();
    await expect(hoja).toBeHidden();
    const f = fila(page, "E2E-LIC-1");
    await expect(f).toContainText("Por vencer");
    await expect(f).toContainText("20 días");
    const id = idDe("E2E-LIC-1");
    expect(sql(`select count(*) from "Evento" where tipo='cumplimiento.obligacion_creada' and "organizationId"=${ORG} and detalle->>'obligacionId'='${id}';`)).toBe("1");
    await page.goto("/inicio");
    const aviso = page.getByTestId("aviso-cumplimiento");
    await expect(aviso).toBeVisible();
    await expect(aviso.getByRole("link", { name: "Revisar cumplimiento" })).toHaveAttribute("href", "/cumplimiento");
  });

  test("editar con fecha pasada la deja Vencida", async ({ page }) => {
    await page.goto("/cumplimiento");
    await fila(page, "E2E-LIC-1").getByRole("button", { name: /Editar/ }).click();
    const hoja = page.getByRole("dialog");
    await hoja.getByLabel("Vencimiento").fill(diaMas(-1));
    await hoja.getByRole("button", { name: "Guardar" }).click();
    await expect(hoja).toBeHidden();
    const f = fila(page, "E2E-LIC-1");
    await expect(f).toContainText("Vencida");
    await expect(f).toContainText("Venció hace 1 día");
    const id = idDe("E2E-LIC-1");
    expect(sql(`select count(*) from "Evento" where tipo='cumplimiento.obligacion_actualizada' and detalle->>'obligacionId'='${id}';`)).toBe("1");
    await page.goto("/inicio");
    await expect(page.getByTestId("aviso-cumplimiento")).toContainText("vencida");
  });

  test("la categoría marcada se distingue de la otra en tema claro y oscuro", async ({ page }) => {
    await page.goto("/cumplimiento");
    for (const tema of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: tema });
      await page.evaluate((t) => document.documentElement.classList.toggle("dark", t === "dark"), tema);
      await fila(page, "E2E-LIC-1").getByRole("button", { name: /Editar/ }).click();
      const hoja = page.getByRole("dialog");
      const ii = hoja.getByRole("radio", { name: "II" });
      await expect(ii).toHaveAttribute("aria-checked", "true");
      const fondo = (l: typeof ii) => l.evaluate((e) => getComputedStyle(e).backgroundColor);
      expect(await fondo(ii), tema).not.toBe(await fondo(hoja.getByRole("radio", { name: "I", exact: true })));
      await page.keyboard.press("Escape");
      await expect(hoja).toBeHidden();
    }
  });

  test("390 px: sin scroll horizontal y la hoja sube desde abajo", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/cumplimiento");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await fila(page, "E2E-LIC-1").getByRole("button", { name: /Editar/ }).click();
    const hoja = page.getByRole("dialog");
    await expect(hoja).toBeVisible();
    await expect.poll(async () => { const b = await hoja.boundingBox(); return b ? Math.round(b.y + b.height) : 0; }).toBe(844);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test.describe("otros roles", () => {
  for (const rol of ["recepcion", "especialista"] as const) {
    test(`${rol}: 404, sin ítem en el menú y la acción directa no escribe`, async ({ browser, baseURL }) => {
      // 1) Con el admin se captura cómo viaja la server action.
      const admin = await browser.newContext({ storageState: authFile("admin"), baseURL: baseURL ?? BASE });
      const pa = await admin.newPage();
      let captura: { id: string; tipo: string; cuerpo: string } | null = null;
      pa.on("request", (req) => {
        const id = req.headers()["next-action"];
        if (req.method() === "POST" && id && req.postData()?.includes(`E2E-ACC-${rol}`)) captura = { id, tipo: req.headers()["content-type"] ?? "", cuerpo: req.postData()! };
      });
      await pa.goto("/cumplimiento");
      await fila(pa, "Habilitación (REPS)").getByRole("button", { name: "Registrar" }).click();
      const hoja = pa.getByRole("dialog");
      await hoja.getByLabel("Número").fill(`E2E-ACC-${rol}`);
      await hoja.getByLabel("Vencimiento").fill(diaMas(200));
      await hoja.getByRole("button", { name: "Guardar" }).click();
      await expect(hoja).toBeHidden();
      await admin.close();
      expect(captura).not.toBeNull();
      sql(`delete from "ObligacionCentro" where numero='E2E-ACC-${rol}';`);

      // 2) El rol sin permiso no ve nada y no puede escribir aunque reenvíe la acción.
      const ctx = await browser.newContext({ storageState: await sesionQa(browser, rol, baseURL ?? BASE), baseURL: baseURL ?? BASE });
      try {
        const page = await ctx.newPage();
        const r = await page.goto("/cumplimiento");
        expect(r?.status()).toBe(404);
        await page.goto("/inicio");
        await expect(page.getByRole("link", { name: "Cumplimiento" })).toHaveCount(0);
        const c = captura!;
        await ctx.request.post("/inicio", { headers: { "next-action": c.id, "content-type": c.tipo }, data: c.cuerpo });
        expect(sql(`select count(*) from "ObligacionCentro" where numero='E2E-ACC-${rol}';`)).toBe("0");
      } finally {
        await ctx.close();
      }
    });
  }
});

test.describe("aislamiento y tipo de centro", () => {
  test.use({ storageState: authFile("admin2") });

  test("el admin de otro centro no ve ni edita las obligaciones del centro 1", async ({ page }) => {
    const idA = idDe("E2E-LIC-1");
    const antes = venceEn();
    await page.goto("/cumplimiento");
    await expect(page.locator("body")).not.toContainText("E2E-LIC-1");
    await fila(page, "Habilitación (REPS)").getByRole("button", { name: "Registrar" }).click();
    let hoja = page.getByRole("dialog");
    await hoja.getByLabel("Número").fill("E2E-LIC-B");
    await hoja.getByLabel("Vencimiento").fill(diaMas(300));
    await hoja.getByRole("button", { name: "Guardar" }).click();
    await expect(hoja).toBeHidden();
    const idB = idDe("E2E-LIC-B");
    expect(sql(`select "organizationId"='${sql(`select id from "Organization" where slug='radex-2-demo';`)}' from "ObligacionCentro" where id='${idB}';`)).toBe("t");

    await fila(page, "E2E-LIC-B").getByRole("button", { name: /Editar/ }).click();
    hoja = page.getByRole("dialog");
    let reescrita = false;
    await page.route("**/cumplimiento", async (route) => {
      const req = route.request();
      if (req.method() === "POST" && req.headers()["next-action"] && req.postData()?.includes(idB)) { reescrita = true; return route.continue({ postData: req.postData()!.replaceAll(idB, idA) }); }
      return route.continue();
    });
    await hoja.getByLabel("Vencimiento").fill(diaMas(999));
    await hoja.getByRole("button", { name: "Guardar" }).click();
    await expect(hoja.getByRole("alert")).toContainText("Obligación no encontrada");
    expect(reescrita).toBe(true);
    expect(venceEn()).toBe(antes);
  });

  test("laboratorio dental: rayos X aparece como No aplica y la hoja no lo ofrece", async ({ page }) => {
    const original = sql(`select "tipoCentro" from "ConfigCentro" where "organizationId"=${ORG2};`);
    sql(`update "ConfigCentro" set "tipoCentro"='LABORATORIO_DENTAL' where "organizationId"=${ORG2};`);
    try {
      await page.goto("/cumplimiento");
      await expect(fila(page, "Licencia de rayos X")).toContainText("No aplica");
      await page.getByRole("button", { name: "Registrar obligación" }).click();
      const hoja = page.getByRole("dialog");
      await hoja.getByRole("combobox", { name: "Tipo" }).click();
      await expect(page.getByRole("option", { name: "Habilitación (REPS)" })).toBeVisible();
      await expect(page.getByRole("option", { name: "Licencia de rayos X" })).toHaveCount(0);
      await page.keyboard.press("Escape");
    } finally {
      if (original) sql(`update "ConfigCentro" set "tipoCentro"='${original}' where "organizationId"=${ORG2};`);
    }
  });
});

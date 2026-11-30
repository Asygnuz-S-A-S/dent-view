import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { authFile, PASSWORD, ROLES } from "./helpers";

// L1 identidad Mesial Hub: íconos públicos, metadatos, logo del kit, sin el nombre viejo y color de marca legible.
const KIT = "../../docs/mesial-hub-logo-kit";
const MAILPIT = "http://127.0.0.1:8025/api/v1";

test.describe("sin sesión", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  const ICONOS: [string, RegExp][] = [
    ["/favicon.ico", /image\/(x-icon|vnd\.microsoft\.icon)/],
    ["/favicon.svg", /image\/svg\+xml/],
    ["/apple-touch-icon.png", /image\/png/],
    ["/icon-192.png", /image\/png/],
    ["/icon-512.png", /image\/png/],
    ["/maskable-512.png", /image\/png/],
    ["/site.webmanifest", /application\/manifest\+json/],
  ];
  for (const [ruta, tipo] of ICONOS) {
    test(`${ruta} es público`, async ({ request }) => {
      const r = await request.get(ruta);
      expect(r.status()).toBe(200);
      expect(r.headers()["content-type"]).toMatch(tipo);
    });
  }

  test("manifest con nombre y color de marca", async ({ request }) => {
    const m = await (await request.get("/site.webmanifest")).json();
    expect([m.name, m.short_name, m.theme_color]).toEqual(["Mesial Hub", "Mesial Hub", "#0D1B26"]);
  });

  test("/ingresar: metadatos, logo del kit, sin nombre viejo y botón legible", async ({ page, request }) => {
    for (const esquema of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: esquema });
      await page.goto("/ingresar");
      await expect(page).toHaveTitle(/Mesial Hub/);
      await expect(page.locator('link[rel=manifest]')).toHaveAttribute("href", "/site.webmanifest");
      expect((await page.locator('meta[name=theme-color]').first().getAttribute("content"))?.toLowerCase()).toBe("#0d1b26");
      expect(await page.locator('link[rel~=icon]').evaluateAll((l) => l.map((x) => x.getAttribute("href")))).toContain("/favicon.ico");
      expect(await page.locator('link[href^="/icon.svg"]').count()).toBe(0);
      expect(await page.locator("body").innerText()).not.toMatch(/dent-?view/i);

      const img = page.locator('[data-marca=logo] img:visible');
      await expect(img).toHaveCount(1);
      const src = (await img.getAttribute("src"))!;
      expect(src).toContain(esquema === "dark" ? "blanco" : "mesial-hub-horizontal.svg");
      const cuerpo = await (await request.get(src)).body();
      expect(cuerpo.equals(fs.readFileSync(`${KIT}/${src.split("/").pop()}`))).toBe(true);

      const c = await page.getByRole("button", { name: "Ingresar" }).evaluate((b) => {
        const cs = getComputedStyle(b);
        // Chrome devuelve oklch(): se normaliza a rgb pintando en un canvas.
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const rgb = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return `rgb(${ctx.getImageData(0, 0, 1, 1).data.slice(0, 3).join(",")})`; };
        return [rgb(cs.color), rgb(cs.backgroundColor)];
      });
      expect(contraste(c[0]!, c[1]!)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

test.describe("admin", () => {
  test.use({ storageState: authFile("admin"), viewport: { width: 1280, height: 800 } });

  test("/inicio: título, logo en el menú y colapsado solo el símbolo", async ({ page }) => {
    await page.goto("/inicio");
    await expect(page).toHaveTitle(/Mesial Hub/);
    expect(await page.locator("body").innerText()).not.toMatch(/dent-?view/i);
    const lateral = page.locator('[data-slot=sidebar-container]');
    const horizontal = lateral.locator('[data-marca=logo] img[src$="mesial-hub-horizontal.svg"]');
    const simbolo = lateral.locator('[data-marca=logo] img[src$="mesial-hub-simbolo.svg"]');
    await expect(horizontal).toBeVisible();
    await page.locator('[data-sidebar=trigger]').first().click();
    await expect(simbolo).toBeVisible();
    await expect(horizontal).toBeHidden();
    await expect.poll(async () => (await lateral.boundingBox())?.width).toBe(48); // espera el fin de la transición
    const [a, caja] = [await simbolo.boundingBox(), await lateral.boundingBox()];
    expect(a!.x).toBeGreaterThanOrEqual(0);
    expect(a!.x + a!.width).toBeLessThanOrEqual(caja!.x + caja!.width);
  });
});

test.describe("superadmin", () => {
  test.use({ storageState: authFile("superadmin") });
  test("/plataforma sin el nombre viejo", async ({ page }) => {
    await page.goto("/plataforma");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    // El correo demo del superadmin (@dentview.demo) es un dato de la base, no texto de marca.
    expect((await page.locator("body").innerText()).replace(/\S+@\S+/g, "")).not.toMatch(/dent-?view/i);
  });
});

test.describe("doctor", () => {
  test.use({ storageState: authFile("doctor") });
  test("el enrolamiento 2FA trae issuer Mesial Hub", async ({ page, baseURL }) => {
    const r = await page.request.post("/api/auth/two-factor/enable", { headers: { Origin: baseURL! }, data: { password: PASSWORD } });
    expect(r.ok()).toBeTruthy();
    const { totpURI } = await r.json();
    expect(totpURI).toMatch(/issuer=Mesial(%20|\+)Hub/);
    expect(totpURI).toContain("otpauth://totp/Mesial%20Hub:");
  });
});

test.describe("correo", () => {
  test.use({ ignoreHTTPSErrors: true });
  test("recuperación: asunto con Mesial Hub y sin el nombre viejo", async ({ request, baseURL }) => {
    const desde = Date.now() - 2000;
    const r = await request.post("/api/auth/request-password-reset", { headers: { Origin: baseURL! }, data: { email: ROLES.admin, redirectTo: "/recuperar/nueva" } });
    expect(r.ok()).toBeTruthy();
    let id = "";
    await expect.poll(async () => {
      const lista = await (await request.get(`${MAILPIT}/search?query=${encodeURIComponent(`to:${ROLES.admin} subject:"Recupera"`)}`)).json();
      id = (lista.messages as { ID: string; Created: string }[]).find((x) => new Date(x.Created).getTime() >= desde)?.ID ?? "";
      return !!id;
    }, { timeout: 30_000 }).toBe(true);
    const m = await (await request.get(`${MAILPIT}/message/${id}`)).json();
    expect(m.Subject).toContain("Mesial Hub");
    // Los enlaces y direcciones (dominio dentview.asygnuz.com) no son texto de marca.
    expect((m.HTML + m.Text).replace(/https?:\/\/\S+|\S+@\S+/g, "")).not.toMatch(/dent-?view/i);
  });
});

// Contraste WCAG entre dos colores css rgb()/rgba().
function contraste(a: string, b: string) {
  const l = (c: string) => {
    const v = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;
  };
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

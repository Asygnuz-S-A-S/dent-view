import { expect, test, type Browser } from "@playwright/test";
import { authFile, PASSWORD } from "./helpers";
import { asegurarUsuario, correoQa } from "./qa-usuarios";

// Estructura: ruta y cuenta en el encabezado.
test.use({ storageState: authFile("admin") });

test("1280: la ruta muestra grupo y página actual", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pacientes");
  const ruta = page.getByRole("navigation", { name: "Ruta" });
  await expect(ruta).toBeVisible();
  await expect(ruta).toContainText("Gestión");
  await expect(ruta.locator("[aria-current=page]")).toHaveText("Pacientes");
  await expect(ruta.getByRole("link")).toHaveCount(0);
  await page.goto("/ordenes/nueva");
  await expect(ruta.getByRole("link", { name: "Órdenes" })).toHaveAttribute("href", "/ordenes");
});

test("390: ruta oculta, lupa y cuenta de 44 px y sin scroll horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pacientes");
  await expect(page.getByRole("navigation", { name: "Ruta" })).toBeHidden();
  for (const nombre of [/^Cuenta de /, "Buscar pacientes y órdenes"]) {
    const caja = (await page.locator("header").getByRole("button", { name: nombre }).boundingBox())!;
    expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

// Sesión desechable (no toca los estados de .auth). Recepción: no exige MFA.
async function cerrarSesion(browser: Browser, baseURL: string, width: number) {
  asegurarUsuario("recepcion");
  const ctx = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, viewport: { width, height: 844 } });
  try {
    const page = await ctx.newPage();
    for (let intento = 0; intento < 6; intento++) {
      await page.goto("/ingresar");
      await page.getByLabel("Correo").fill(correoQa("recepcion"));
      await page.getByLabel("Contraseña").fill(PASSWORD);
      const resp = page.waitForResponse((r) => r.url().includes("/api/auth/sign-in/email"));
      await page.getByRole("button", { name: "Ingresar" }).click();
      if ((await resp).status() !== 429) break;
      await page.waitForTimeout(30_000);
    }
    await page.waitForURL(/\/inicio/);
    await page.locator("header").getByRole("button", { name: /^Cuenta de / }).click();
    await page.getByRole("menuitem", { name: "Salir" }).click();
    await expect(page).toHaveURL(/\/ingresar/);
    await page.goto("/inicio");
    await expect(page).toHaveURL(/\/ingresar/);
  } finally {
    await ctx.close();
  }
}

for (const width of [1280, 390]) {
  test(`${width}: cerrar sesión desde el encabezado`, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await cerrarSesion(browser, baseURL!, width);
  });
}

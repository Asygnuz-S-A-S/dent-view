import { expect, test } from "@playwright/test";
import { authFile } from "./helpers";

// L1 apariencia: sin contenedores con borde completo, sombras por token, objetivos táctiles, movimiento reducido y foco visible.
test.use({ storageState: authFile("admin") });

const RUTAS = ["/inicio", "/pacientes", "/agenda", "/ordenes"];

for (const esquema of ["light", "dark"] as const) {
  test(`sin contenedores con borde completo en las rutas principales (${esquema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: esquema });
    for (const ruta of RUTAS) {
      await page.goto(ruta);
      await page.waitForLoadState("networkidle");
      const cajas = await page.evaluate(() =>
        [...document.querySelectorAll("#contenido *")]
          .filter((el) => !el.matches("input,select,textarea,button,[role=combobox],a,svg,svg *,[data-slot=badge]"))
          .filter((el) => {
            const cs = getComputedStyle(el);
            const todos = ["Top", "Right", "Bottom", "Left"].every(
              (l) => parseFloat(cs.getPropertyValue(`border-${l.toLowerCase()}-width`)) >= 1 && cs.getPropertyValue(`border-${l.toLowerCase()}-style`) !== "none",
            );
            return todos && el.getBoundingClientRect().width >= 200;
          })
          .map((el) => el.getAttribute("data-slot") ?? el.tagName),
      );
      expect(cajas, ruta).toEqual([]);
    }
  });
}

test("las tarjetas tienen sombra y la sombra cambia en oscuro", async ({ page }) => {
  const sombra = async () => page.locator("[data-slot=card]").first().evaluate((el) => getComputedStyle(el).boxShadow);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/pacientes");
  const claro = await sombra();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  const oscuro = await sombra();
  expect(claro).not.toBe("none");
  expect(oscuro).not.toBe("none");
  expect(claro).not.toBe(oscuro);
});

test("390 px: botón primario y menú de al menos 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pacientes");
  const alto = async (loc: ReturnType<typeof page.locator>) => (await loc.first().boundingBox())!.height;
  expect(await alto(page.getByRole("button", { name: "Nuevo paciente" }).or(page.getByRole("link", { name: "Nuevo paciente" })))).toBeGreaterThanOrEqual(44);
  await page.getByRole("button", { name: "Toggle Sidebar" }).first().click();
  expect(await alto(page.getByRole("link", { name: "Pacientes", exact: true }))).toBeGreaterThanOrEqual(44);
});

test("con movimiento reducido el botón no se transforma al presionar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/pacientes");
  const boton = page.locator("[data-slot=button]:not([aria-haspopup]):visible").first();
  const caja = (await boton.boundingBox())!;
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
  await page.mouse.down();
  expect(await boton.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  await page.mouse.up();
});

test("el foco por teclado se ve en menú, botón e input", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pacientes");
  const visible = (el: Element) => { const cs = getComputedStyle(el); return cs.boxShadow !== "none" || (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0); };
  const vistos = new Set<string>();
  for (let i = 0; i < 60 && vistos.size < 3; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate((f) => {
      const el = document.activeElement!;
      const tipo = el.closest("[data-sidebar=menu-button]") ? "menu" : el.matches("[data-slot=button]") ? "boton" : el.matches("input") ? "input" : null;
      return tipo ? { tipo, ok: new Function("el", `return (${f})(el)`)(el) } : null;
    }, visible.toString());
    if (r) { expect(r.ok, r.tipo).toBe(true); vistos.add(r.tipo); }
  }
  expect([...vistos].sort()).toEqual(["boton", "input", "menu"]);
});

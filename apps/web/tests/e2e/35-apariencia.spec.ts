import { expect, test } from "@playwright/test";
import { authFile } from "./helpers";
import { sesionQa } from "./qa-usuarios";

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

// L6: el azul acero anterior no sobrevive en los tokens calculados (comparación en sRGB vía canvas 1x1).
for (const esquema of ["light", "dark"] as const) {
  test(`los tokens de marca no conservan el azul acero anterior (${esquema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: esquema });
    await page.goto("/inicio");
    const distancias = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const rgb = (c: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = "#000";
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const viejos = ["oklch(0.48 0.09 225)", "oklch(0.74 0.1 220)", "oklch(0.62 0.09 225)"].map(rgb);
      const cs = getComputedStyle(document.documentElement);
      return ["--primary", "--ring", "--sidebar-primary", "--chart-1", "--accent"].map((t) => {
        const v = rgb(cs.getPropertyValue(t).trim());
        return [t, Math.min(...viejos.map((o) => Math.hypot(v[0] - o[0], v[1] - o[1], v[2] - o[2])))] as const;
      });
    });
    for (const [token, d] of distancias) expect(d, token).toBeGreaterThan(12);
  });
}

// L6: a 390 px ningún control interactivo visible de las pantallas auditadas mide menos de 44 px.
// Exentos: enlaces dentro de texto (WCAG 2.5.8) y la cuadrícula de la agenda, que marca sus superficies con data-area-tactil (franjas de 15 min y «Llegó», con área táctil ampliada).
const RUTAS_TACTIL = ["/inicio", "/pacientes", "/agenda", "/ordenes", "/estudios", "/informes", "/planes", "/facturacion", "/ajustes", "/perfil"];
const pequenos = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const sel = "a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=combobox],[role=switch],[role=checkbox],[role=menuitem]";
    return [...document.querySelectorAll<HTMLElement>(sel)]
      .filter((el) => !el.closest("[data-area-tactil],[aria-hidden=true],[hidden],.sr-only") && !el.matches("[data-area-tactil]"))
      .filter((el) => !(el.matches("a") && getComputedStyle(el).display === "inline"))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ el, r }) => r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && (r.height < 43.99 || r.width < 43.99) && !(el.matches("input[type=checkbox],input[type=radio]") && el.closest("label")))
      .map(({ el, r }) => `${el.tagName.toLowerCase()} «${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}» ${Math.round(r.width)}x${Math.round(r.height)}`);
  });
test("390 px: todos los controles interactivos de las pantallas auditadas miden >= 44 px", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const ruta of RUTAS_TACTIL) {
    await page.goto(ruta);
    await page.waitForLoadState("networkidle");
    expect(await pequenos(page), ruta).toEqual([]);
  }
});
test.describe("visitante 390 px", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("/demo: el panel de pestañas muestra foco por teclado", async ({ page }) => {
    await page.goto("/demo");
    await page.waitForLoadState("networkidle");
    const panel = page.locator("[role=tabpanel]:visible").first();
    await panel.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(panel).toBeFocused();
    expect(await panel.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
  });
  test("rutas públicas: controles >= 44 px", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const ruta of ["/", "/demo", "/privacidad", "/ingresar", "/recuperar", "/valoracion/guia"]) {
      await page.goto(ruta);
      await page.waitForLoadState("networkidle");
      expect(await pequenos(page), ruta).toEqual([]);
    }
  });
});
for (const rol of ["recepcion", "especialista"] as const) {
  test(`390 px: /inicio como ${rol} sin controles < 44 px`, async ({ browser, baseURL }) => {
    const c = await browser.newContext({ storageState: await sesionQa(browser, rol, baseURL!), baseURL: baseURL! });
    try {
      const page = await c.newPage();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/inicio");
      await page.waitForLoadState("networkidle");
      expect(await pequenos(page)).toEqual([]);
    } finally { await c.close(); }
  });
}
test("390 px: el menú móvil abierto no tiene controles < 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/inicio");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-sidebar=trigger]").first().click();
  const hoja = page.locator("[data-mobile=true]");
  await expect(hoja).toBeVisible();
  await page.waitForTimeout(500);
  const chicos = await hoja.evaluate((h) =>
    [...h.querySelectorAll<HTMLElement>("a,button")]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && (r.height < 43.99 || r.width < 43.99))
      .map(({ el, r }) => `${el.tagName.toLowerCase()} «${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}» ${Math.round(r.width)}x${Math.round(r.height)}`),
  );
  expect(chicos).toEqual([]);
});
test.describe("superadmin 390 px", () => {
  test.use({ storageState: authFile("superadmin") });
  test("/plataforma: controles >= 44 px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/plataforma");
    await page.waitForLoadState("networkidle");
    expect(await pequenos(page)).toEqual([]);
  });
});

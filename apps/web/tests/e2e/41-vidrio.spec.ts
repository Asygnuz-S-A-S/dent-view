import { expect, type Locator, type Page, test } from "@playwright/test";
import { authFile } from "./helpers";

// L2 Liquid Glass: vidrio con soporte, fallback sólido (transparencia reducida / contraste alto), sin blur en listas y menú móvil.
test.use({ storageState: authFile("admin") });

const alfa = (c: string) => {
  const m = c.match(/\/\s*([\d.]+)\s*\)/) ?? c.match(/rgba\([^)]*,\s*([\d.]+)\)/);
  return m ? +m[1] : 1;
};
const estilo = (l: Locator) =>
  l.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { bf: cs.backdropFilter || cs.getPropertyValue("-webkit-backdrop-filter") || "none", bg: cs.backgroundColor, bgImg: cs.backgroundImage, os: cs.outlineStyle, ow: parseFloat(cs.outlineWidth) };
  });
const emular = async (page: Page, name: string, value: string) => {
  const s = await page.context().newCDPSession(page);
  await s.send("Emulation.setEmulatedMedia", { features: [{ name, value }] });
};

type Modo = "vidrio" | "transparencia" | "contraste";
async function recorrido(page: Page, modo: Modo) {
  await page.setViewportSize({ width: 1280, height: 800 });
  if (modo === "transparencia") await emular(page, "prefers-reduced-transparency", "reduce");
  if (modo === "contraste") await emular(page, "prefers-contrast", "more");
  const comprobar = async (nombre: string, l: Locator) => {
    const e = await estilo(l);
    if (modo === "vidrio") {
      expect(e.bf, `${nombre} backdrop-filter`).not.toBe("none");
      expect(alfa(e.bg) < 1 || e.bgImg !== "none", `${nombre} fondo translúcido (${e.bg})`).toBe(true);
      expect(alfa(e.bg), nombre).toBeLessThan(1);
    } else {
      expect(e.bf, `${nombre} backdrop-filter`).toBe("none");
      expect(alfa(e.bg), `${nombre} alfa`).toBe(1);
      if (modo === "contraste") {
        expect(e.os, nombre).toBe("solid");
        expect(e.ow, nombre).toBeGreaterThanOrEqual(1);
      }
    }
  };
  await page.goto("/pacientes");
  await page.waitForLoadState("networkidle");
  await comprobar("encabezado", page.locator("header").first());

  // Hoja "Nuevo paciente" (también cubre el panel sheet).
  await page.getByRole("button", { name: "Nuevo paciente" }).click();
  await comprobar("sheet", page.locator("[data-slot=sheet-content]"));
  await expect(page.locator("[data-slot=sheet-footer]").first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-slot=sheet-content]")).toHaveCount(0);

  // Paleta de comandos (diálogo con Command transparente).
  await page.getByRole("button", { name: "Buscar pacientes y órdenes" }).click();
  const dlg = page.locator("[data-slot=dialog-content]");
  await comprobar("diálogo", dlg);
  expect((await estilo(dlg.locator("[data-slot=command]"))).bg).toBe("rgba(0, 0, 0, 0)");
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);

  // Dropdown del selector de centro.
  await page.locator("[data-slot=dropdown-menu-trigger]").first().click();
  await comprobar("dropdown", page.locator("[data-slot=dropdown-menu-content]"));
  await page.keyboard.press("Escape");

  // Popover del combobox.
  await page.goto("/ordenes/nueva");
  await page.getByRole("combobox", { name: "Paciente" }).click();
  await comprobar("popover", page.locator("[data-slot=popover-content]"));
}

test("vidrio activo en encabezado, sheet, diálogo, paleta, dropdown y popover", async ({ page }) => {
  await recorrido(page, "vidrio");
});
test("transparencia reducida: superficies sólidas", async ({ page }) => {
  await recorrido(page, "transparencia");
});
test("contraste alto: superficies sólidas con borde", async ({ page }) => {
  await recorrido(page, "contraste");
});

test("sin blur en el contenido de las listas", async ({ page }) => {
  for (const ruta of ["/pacientes", "/ordenes", "/estudios"]) {
    await page.goto(ruta);
    await page.waitForLoadState("networkidle");
    const n = await page.evaluate(() => [...document.querySelectorAll("#contenido *")].filter((el) => getComputedStyle(el).backdropFilter !== "none").length);
    expect(n, ruta).toBe(0);
  }
});

test.describe("móvil 390", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test("menú lateral como hoja de vidrio, cierra con Escape y toque fuera, foco vuelve", async ({ page }) => {
    await page.goto("/pacientes");
    await page.waitForLoadState("networkidle");
    const trigger = page.getByRole("button", { name: "Toggle Sidebar" }).first();
    const menu = page.locator("[data-slot=sidebar][data-mobile=true]");
    const volvio = () => page.evaluate(() => document.activeElement?.outerHTML.slice(0, 160) ?? "");
    await trigger.click();
    await expect(menu).toBeVisible();
    expect((await estilo(menu)).bf).not.toBe("none");
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect.poll(volvio).toContain("sidebar-trigger");
    await trigger.click();
    await expect(menu).toBeVisible();
    await page.mouse.click(380, 400);
    await expect(menu).toHaveCount(0);
    await expect.poll(volvio).toContain("sidebar-trigger");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("nunca vidrio sobre vidrio: dropdown abierto sobre el menú es sólido", async ({ page }) => {
    await page.goto("/pacientes");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Toggle Sidebar" }).first().click();
    await page.locator("[data-slot=sidebar][data-mobile=true] [data-slot=dropdown-menu-trigger]").first().click();
    const dd = await estilo(page.locator("[data-slot=dropdown-menu-content]"));
    expect(dd.bf).toBe("none");
    expect(alfa(dd.bg)).toBe(1);
    const h = await estilo(page.locator("header").first());
    expect(h.bf).toBe("none");
  });
});

test("movimiento reducido: solo fundido en las superficies", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/pacientes");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-slot=dropdown-menu-trigger]").first().click();
  const dd = page.locator("[data-slot=dropdown-menu-content]");
  await expect(dd).toBeVisible();
  const r = await dd.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { n: el.getAnimations().length, s: cs.getPropertyValue("--tw-enter-scale").trim(), y: cs.getPropertyValue("--tw-enter-translate-y").trim() };
  });
  expect(r.n).toBeGreaterThan(0);
  expect(r.s).toBe("1");
  expect(r.y).toBe("0");
});

test.describe("menú móvil al navegar", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test("se cierra al ir a otra página y al tocar la actual", async ({ page }) => {
    await page.goto("/pacientes");
    await page.waitForLoadState("networkidle");
    const menu = page.locator("[data-slot=sidebar][data-mobile=true]");
    for (const nombre of ["Pacientes", "Órdenes"]) {
      await page.getByRole("button", { name: "Toggle Sidebar" }).first().click();
      await menu.getByRole("link", { name: nombre, exact: true }).click();
      await expect(menu).toHaveCount(0);
    }
    await expect(page).toHaveURL(/\/ordenes$/);
  });
});

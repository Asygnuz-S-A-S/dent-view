import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";

// L3: login dividido con key visual de marca (/ingresar, /ingresar/2fa, /recuperar), sin sesión.
test.use({ storageState: { cookies: [], origins: [] } });

const RUTAS = ["/ingresar", "/ingresar/2fa", "/recuperar"];
const emular = async (page: Page, name: string, value: string) => {
  const s = await page.context().newCDPSession(page);
  await s.send("Emulation.setEmulatedMedia", { features: [{ name, value }] });
};
const caja = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!;

test("1280: dos columnas con símbolo y capturas en vidrio", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/ingresar");
  const aside = await caja(page.locator("aside"));
  const card = await caja(page.locator("[data-slot=card]"));
  expect(aside.x + aside.width).toBeLessThanOrEqual(card.x);
  await expect(page.locator('aside img[src*="simbolo-blanco-coral"]:visible').first()).toBeVisible();
  const img = page.locator("figure.vidrio picture img:visible").first();
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test("390x844: formulario sin desplazarse y sin scroll horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ingresar");
  for (const l of [page.getByLabel("Correo"), page.getByLabel("Contraseña"), page.getByRole("button", { name: "Ingresar" })]) {
    const b = await caja(l);
    expect(b.y + b.height).toBeLessThanOrEqual(844);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await expect(page.locator("figure")).toHaveCount(2);
  await expect(page.locator("figure").first()).toBeHidden();
});

test("768x1024: sin scroll horizontal ni solapes", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/ingresar");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const aside = await caja(page.locator("aside"));
  const card = await caja(page.locator("[data-slot=card]"));
  expect(aside.y + aside.height).toBeLessThanOrEqual(card.y);
});

test("1024 y 1280: ninguna figura toca la frase ni tapa el símbolo grande", async ({ page }) => {
  const cruza = (a: { x: number; y: number; width: number; height: number }, b: typeof a) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (const [width, height] of [[1024, 768], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/ingresar");
    const frases = await page.locator("aside p").all();
    const figuras = await page.locator("figure").all();
    expect(figuras.length).toBeGreaterThan(0);
    const simbolo = width === 1280 ? await caja(page.locator("[data-simbolo-grande]")) : null;
    for (const f of figuras) {
      const fb = await caja(f);
      for (const p of frases) expect(cruza(fb, await caja(p)), `${width}: figura sobre frase`).toBe(false);
      if (simbolo) expect(cruza(fb, simbolo), "figura sobre el símbolo grande").toBe(false);
    }
  }
});

test("la franja de marca mide lo que su contenido (390 y 768)", async ({ page }) => {
  for (const [width, height, max] of [[390, 844, 96], [768, 1024, 240]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/ingresar");
    expect((await caja(page.locator("aside"))).height, `${width}`).toBeLessThanOrEqual(max);
  }
});

test("controles táctiles de 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const ruta of RUTAS) {
    await page.goto(ruta);
    const medidas = await page.locator("[data-slot=card] :is(input, button, a)").evaluateAll((els) =>
      els.filter((e) => (e as HTMLElement).offsetParent && !(e as HTMLInputElement).hidden).map((e) => ({ n: e.getAttribute("aria-label") ?? e.textContent ?? e.id, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width })),
    );
    expect(medidas.length, ruta).toBeGreaterThan(0);
    for (const m of medidas) expect(m.h, `${ruta} ${m.n}`).toBeGreaterThanOrEqual(43.5);
  }
  await page.goto("/ingresar");
  const ver = await caja(page.getByRole("button", { name: "Mostrar clave" }));
  expect(ver.width).toBeGreaterThanOrEqual(43.5);
});

test("orden de tabulación con foco visible y ver contraseña", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/ingresar");
  await page.getByLabel("Correo").focus();
  const esperado = ["#password", '[aria-label="Mostrar clave"]', 'button[type=submit]', 'a[href="/recuperar"]'];
  for (const sel of esperado) {
    await page.keyboard.press("Tab");
    const foco = page.locator(sel);
    await expect(foco).toBeFocused();
    const v = await foco.evaluate((e) => { const cs = getComputedStyle(e); return { os: cs.outlineStyle, bs: cs.boxShadow }; });
    expect(v.os !== "none" || v.bs !== "none", `foco visible en ${sel}`).toBe(true);
  }
  await page.getByRole("button", { name: "Mostrar clave" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: "Ocultar clave" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Ocultar clave" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "password");
  await expect(page.getByLabel("Contraseña")).toHaveCount(1);
});

test("transparencia reducida: tarjeta y capturas sólidas", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const leer = (l: ReturnType<Page["locator"]>) => l.evaluate((e) => { const cs = getComputedStyle(e); return { bf: cs.backdropFilter || cs.getPropertyValue("-webkit-backdrop-filter") || "none", bg: cs.backgroundColor }; });
  await page.goto("/ingresar");
  expect((await leer(page.locator("[data-slot=card]"))).bf).not.toBe("none");
  await emular(page, "prefers-reduced-transparency", "reduce");
  for (const l of [page.locator("[data-slot=card]"), page.locator("figure.vidrio").first()]) {
    const e = await leer(l);
    expect(e.bf).toBe("none");
    expect(e.bg).not.toMatch(/\/|rgba/);
  }
});

test("movimiento reducido: sin animación", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const anim = () => page.evaluate(() => [document.querySelector("[data-slot=card]"), document.querySelector("figure.vidrio")].map((e) => getComputedStyle(e!).animationName));
  await page.goto("/ingresar");
  expect(await anim()).toEqual(["entrar", "flotar"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await anim()).toEqual(["none", "none"]);
});

test("versión al pie e imágenes del panel", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const ruta of RUTAS) {
    await page.goto(ruta);
    await expect(page.locator("[data-version]")).toHaveText(/\S+ · \S+/);
  }
  await page.goto("/ingresar");
  for (const i of await page.locator("aside img").all()) {
    expect(await i.getAttribute("width")).toBeTruthy();
    expect(await i.getAttribute("height")).toBeTruthy();
    expect(await i.getAttribute("alt")).not.toBeNull();
  }
  for (const f of ["agenda-640.avif", "agenda-960.webp", "visor-640.avif", "visor-960.webp"]) {
    const ancho = Number(/-(\d+)\./.exec(f)![1]);
    const r = await request.get(`/marca/capturas/${f}`);
    expect(r.status(), f).toBe(200);
    expect((await r.body()).length, f).toBeLessThanOrEqual(150 * 1024);
    expect((await sharp(await r.body()).metadata()).width, f).toBe(ancho);
    expect((await sharp(await r.body()).metadata()).height, f).toBe(ancho * 0.625);
  }
});

test("CLS 0 en la carga", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/ingresar");
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBe(0);
});

test("contraste de la frase sobre la tinta y axe en claro y oscuro", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const esquema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: esquema, reducedMotion: "reduce" }); // sin transición de color que axe mida a medias
    for (const ruta of RUTAS) {
      await page.goto(ruta);
      const graves = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${esquema} ${ruta}: ${v.id}`);
      expect(graves).toEqual([]);
    }
    await page.goto("/ingresar");
    const [fg, bg] = await page.locator("aside p").evaluate((p) => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const rgb = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)); };
      return [rgb(getComputedStyle(p).color), rgb(getComputedStyle(p.closest("aside")!).backgroundColor)];
    });
    const L = (c: number[]) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    const [a, b] = [L(fg!), L(bg!)];
    expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
  }
});

test("clave errada: error en línea asociado al campo", async ({ page }) => {
  await page.goto("/ingresar");
  await page.getByLabel("Correo").fill("nadie@ejemplo.invalid");
  await page.getByLabel("Contraseña").fill("incorrecta-123");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.locator("#error-ingreso")).toHaveText(/incorrectos|Demasiados intentos/);
  await expect(page.locator("#password")).toHaveAttribute("aria-describedby", "error-ingreso");
});

test("2FA: el error en línea queda ligado al campo", async ({ page }) => {
  await page.goto("/ingresar/2fa");
  await page.locator("#codigo").fill("000 000"); // pegado con espacio; al completar seis dígitos se envía solo
  await expect(page.locator("#error-codigo")).toBeVisible();
  await expect(page.locator("#codigo")).toHaveAttribute("aria-describedby", "error-codigo");
  await expect(page.locator("#codigo")).toHaveValue("");
  await expect(page.locator("#codigo")).toBeFocused();
});

test("recuperar: el correo trae inputmode=email", async ({ page }) => {
  await page.goto("/recuperar");
  await expect(page.locator("#email")).toHaveAttribute("inputmode", "email");
});

// axe deja en "incomplete" el contraste sobre fondos translúcidos: se mide aquí mezclando el tinte del vidrio sobre el fondo.
test("contraste del texto sobre la tarjeta de vidrio en claro y oscuro", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const esquema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: esquema, reducedMotion: "reduce" });
    await page.goto("/ingresar");
    const razones = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const rgba = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255]; };
      const mezcla = (f: number[], b: number[]) => [0, 1, 2].map((i) => f[i]! * f[3]! + b[i]! * (1 - f[3]!));
      const L = (c: number[]) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
      const sec = rgba(getComputedStyle(document.querySelector("section")!).backgroundColor);
      const base = mezcla(sec, [255, 255, 255, 1].map((v, i) => (i < 3 ? (document.documentElement.classList.contains("dark") ? 0 : 255) : v)));
      const tinte = rgba(getComputedStyle(document.querySelector("[data-slot=card]")!).backgroundColor);
      const fondo = mezcla(tinte, base);
      return ["[data-slot=card-description]", 'a[href="/recuperar"]'].map((s) => {
        const a = L(rgba(getComputedStyle(document.querySelector(s)!).color).slice(0, 3));
        const b = L(fondo);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
    });
    for (const r of razones) expect(r, esquema).toBeGreaterThanOrEqual(4.5);
  }
});

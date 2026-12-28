import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { authFile } from "./helpers";
import { sesionQa, sql } from "./qa-usuarios";

const SIN_SESION = { cookies: [], origins: [] };
const MAILPIT = "http://127.0.0.1:8025/api/v1";
const DOM = "@e2e-demo.ejemplo.invalid";
const correo = (n: string) => `qa+${n}${DOM}`;
const cuenta = (c: string) => sql(`select count(*) from "SolicitudDemo" where correo='${c}';`);

async function llenar(page: Page, c: string, extra: { nombre?: string; mensaje?: string; celular?: string; correo?: string; consentir?: boolean } = {}) {
  await page.getByLabel("Nombre").fill(extra.nombre ?? "QA Demo");
  await page.getByLabel("Centro", { exact: true }).fill("Centro QA Demo");
  await page.locator("#tipoCentro").selectOption("CENTRO_RADIOLOGICO");
  await page.getByLabel("Ciudad").fill("Bogotá");
  await page.getByLabel("Celular").fill(extra.celular ?? "300 123 4567");
  await page.getByLabel("Correo").fill(extra.correo ?? c);
  if (extra.mensaje) await page.getByLabel("Mensaje (opcional)").fill(extra.mensaje);
  if (extra.consentir !== false) await page.getByLabel(/Autorizo el tratamiento/).check();
}
const enviar = (page: Page) => page.getByRole("button", { name: "Solicita una demo" }).click();

test.describe.configure({ mode: "serial" });
test.afterAll(() => { sql(`delete from "SolicitudDemo" where correo like '%${DOM}';`); });

let accion: { id: string; tipo: string; cuerpo: string } | null = null;

test.describe("visitante", () => {
  test.use({ storageState: SIN_SESION });

  test("envío feliz: 200, sin errores de CSP, fila con consentimiento y correo de aviso", async ({ page, request }) => {
    expect((await request.get("/demo", { maxRedirects: 0 })).status()).toBe(200);
    const csp: string[] = [];
    page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
    // Violaciones de CSP que no llegan a la consola (p. ej. la sonda Function("") de zod en el cliente).
    await page.addInitScript(() => {
      (window as unknown as { __csp: string[] }).__csp = [];
      document.addEventListener("securitypolicyviolation", (e) => (window as unknown as { __csp: string[] }).__csp.push(e.violatedDirective));
    });
    const inicio = Date.now();
    await page.goto("/demo");
    await expect(page.getByRole("heading", { level: 1, name: "Habla con nosotros" })).toBeVisible();
    expect(await page.getByText(/\$|COP|precio/i).count()).toBe(0);
    const c = correo("feliz");
    await llenar(page, c, { nombre: "QA Feliz", mensaje: "<img src=x onerror=alert(1)>" });
    await enviar(page);
    await expect(page.getByRole("status")).toContainText("Recibimos tu solicitud");
    expect(csp).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
    expect(sql(`select ("consentimientoEn" is not null) || '|' || "versionAviso" || '|' || estado from "SolicitudDemo" where correo='${c}';`)).toBe("true|2026-12-01|NUEVA");
    test.info().annotations.push({ type: "ipTruncada", description: sql(`select coalesce("ipTruncada",'(null)') from "SolicitudDemo" where correo='${c}';`) });
    // Aviso: asunto fijo y sin datos del visitante.
    let msg: { Subject: string; ID: string; Created: string } | undefined;
    await expect.poll(async () => {
      const r = await (await request.get(`${MAILPIT}/search?query=${encodeURIComponent('subject:"Nueva solicitud de demo" to:ventas@dentview.local')}`)).json();
      msg = r.messages?.find((m: { Created: string }) => new Date(m.Created).getTime() >= inicio - 2000);
      return !!msg;
    }, { timeout: 20_000 }).toBe(true);
    expect(msg!.Subject).toBe("Nueva solicitud de demo");
    const det = await (await request.get(`${MAILPIT}/message/${msg!.ID}`)).json();
    for (const dato of ["QA Feliz", "Centro QA Demo", "3001234567", "300 123 4567", c]) { expect(det.Subject + det.Text).not.toContain(dato); }
  });

  test("sin consentimiento: error junto a la casilla y no se guarda", async ({ page }) => {
    const c = correo("sinconsent");
    await page.goto("/demo");
    await llenar(page, c, { consentir: false });
    await enviar(page);
    const casilla = page.getByLabel(/Autorizo el tratamiento/);
    await expect(casilla).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(`#${await casilla.getAttribute("aria-describedby")}`)).toContainText("aviso de privacidad");
    expect(cuenta(c)).toBe("0");
    // React 19 reinicia el formulario tras la acción: el tipo debe seguir elegido.
    await expect(page.locator("#tipoCentro")).toHaveValue("CENTRO_RADIOLOGICO");
    await casilla.check();
    await enviar(page);
    await expect(page.getByRole("status")).toContainText("Recibimos tu solicitud");
    expect(cuenta(c)).toBe("1");
  });

  test("pestañas y select: sigue la pestaña salvo elección manual", async ({ page }) => {
    await page.goto("/demo");
    await page.getByRole("tab", { name: "Clínica y consultorio" }).click();
    await expect(page.locator("#tipoCentro")).toHaveValue("CLINICA_ODONTOLOGICA");
    await page.getByRole("tab", { name: "Laboratorio" }).click();
    await expect(page.locator("#tipoCentro")).toHaveValue("LABORATORIO_DENTAL");
    await page.locator("#tipoCentro").selectOption("CENTRO_RADIOLOGICO");
    await page.getByRole("tab", { name: "Gerencia" }).click();
    await expect(page.locator("#tipoCentro")).toHaveValue("CENTRO_RADIOLOGICO");
  });

  test("correo y celular inválidos: errores en línea, foco en el primero", async ({ page }) => {
    const c = correo("invalido");
    await page.goto("/demo");
    await llenar(page, c, { celular: "6015550166", correo: "ana@" });
    await enviar(page);
    await expect(page.locator("#err-celular")).toBeVisible();
    await expect(page.locator("#err-correo")).toBeVisible();
    await expect(page.getByLabel("Celular")).toBeFocused();
    expect(cuenta("ana@")).toBe("0");
  });

  test("HTML: el nombre se rechaza y el mensaje se muestra escapado en /plataforma", async ({ page, browser, baseURL }) => {
    await page.goto("/demo");
    await llenar(page, correo("html"), { nombre: "<b>x</b>" });
    await enviar(page);
    await expect(page.locator("#err-nombre")).toBeVisible();
    expect(cuenta(correo("html"))).toBe("0");

    const ctx = await browser.newContext({ storageState: authFile("superadmin"), baseURL });
    const p = await ctx.newPage();
    let dialogo = false;
    p.on("dialog", (d) => { dialogo = true; void d.dismiss(); });
    // La capturamos para el negativo de roles.
    p.on("request", (req) => { const id = req.headers()["next-action"]; if (req.method() === "POST" && id && req.postData()?.includes("CONTACTADA")) accion = { id, tipo: req.headers()["content-type"] ?? "", cuerpo: req.postData()! }; });
    await p.goto("/plataforma/solicitudes");
    const fila = p.getByRole("row").filter({ hasText: "<img src=x onerror=alert(1)>" }).first();
    await expect(fila.getByText("<img src=x onerror=alert(1)>")).toBeVisible();
    await expect(p.locator('img[src="x"]')).toHaveCount(0);
    await fila.getByLabel(/Estado de la solicitud/).selectOption("CONTACTADA");
    await fila.getByRole("button", { name: "Guardar" }).click();
    await expect.poll(() => sql(`select estado from "SolicitudDemo" where correo='${correo("feliz")}';`)).toBe("CONTACTADA");
    expect(dialogo).toBe(false);
    expect(accion).not.toBeNull();
    await ctx.close();
  });

  test("honeypot: éxito aparente, 0 filas, y Tab nunca cae en la trampa", async ({ page }) => {
    const c = correo("trampa");
    await page.goto("/demo");
    await llenar(page, c);
    await page.locator("[name=sitio_web]").fill("http://spam");
    await enviar(page);
    await expect(page.getByRole("status")).toContainText("Recibimos tu solicitud");
    expect(cuenta(c)).toBe("0");
    await page.goto("/demo");
    await page.getByLabel("Mensaje (opcional)").focus();
    await page.keyboard.press("Tab");
    await expect(page.getByLabel(/Autorizo el tratamiento/)).toBeFocused();
    await page.keyboard.press("Tab"); // el enlace al aviso
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Solicita una demo" })).toBeFocused();
  });

  test("sin JavaScript el formulario envía", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ storageState: SIN_SESION, javaScriptEnabled: false, baseURL });
    const page = await ctx.newPage();
    const c = correo("sinjs");
    await page.goto("/demo");
    await llenar(page, c);
    await enviar(page);
    await expect(page.getByRole("status")).toContainText("Recibimos tu solicitud");
    expect(cuenta(c)).toBe("1");
    await ctx.close();
  });

  test("límite por hora: con 5 filas de la misma IP responde espera y no inserta", async ({ page }) => {
    const ip = sql(`select "ipTruncada" from "SolicitudDemo" where correo='${correo("feliz")}';`);
    for (let i = 0; i < 5; i++) sql(`insert into "SolicitudDemo"(id,nombre,centro,"tipoCentro",ciudad,celular,correo,"consentimientoEn","versionAviso","ipTruncada") values ('e2e-demo-lim-${i}','QA','QA','CENTRO_RADIOLOGICO','X','3001234567','qa+lim${i}${DOM}',now(),'2026-12-01',${ip ? `'${ip}'` : "null"});`);
    const c = correo("limite");
    await page.goto("/demo");
    await llenar(page, c);
    await enviar(page);
    await expect(page.getByRole("alert").filter({ hasText: "Inténtalo de nuevo en una hora" })).toBeVisible();
    expect(cuenta(c)).toBe("0");
  });
});

test.describe("390 px", () => {
  test.use({ storageState: SIN_SESION, viewport: { width: 390, height: 844 } });

  test("una mano: sin scroll horizontal, campos de 44 px, teclados, pestañas y axe", async ({ page }) => {
    for (const esquema of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: esquema });
      await page.goto("/demo");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const graves = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(graves.map((v) => v.id), esquema).toEqual([]);
    }
    for (const l of ["Nombre", "Ciudad", "Celular", "Correo"]) {
      const b = (await page.getByLabel(l, { exact: true }).boundingBox())!;
      expect(b.height, l).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByLabel("Celular")).toHaveAttribute("inputmode", "tel");
    await expect(page.getByLabel("Celular")).toHaveAttribute("autocomplete", "tel-national");
    await expect(page.getByLabel("Correo")).toHaveAttribute("inputmode", "email");
    await expect(page.getByLabel("Correo")).toHaveAttribute("autocomplete", "email");
    const boton = page.getByRole("button", { name: "Solicita una demo" });
    await boton.scrollIntoViewIfNeeded();
    await expect(boton).toBeInViewport();
    expect((await boton.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const tabs = page.getByRole("tab");
    await tabs.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toContainText("Menos papeleo, más pacientes atendidos");
  });
});

const PESTANAS: [string, RegExp][] = [["Radiológico", /remitentes piden/], ["Clínica y consultorio", /Menos papeleo/], ["Odontólogo particular", /consultorio completo/], ["Laboratorio", /Cada trabajo a la vista/], ["Gerencia", /RIPS, facturas y licencias/]];
for (const ancho of [390, 768, 1024, 1280]) {
  test.describe(`${ancho} px: maquetación`, () => {
    test.use({ storageState: SIN_SESION, viewport: { width: ancho, height: 900 } });

    test("sin scroll horizontal, pestañas completas y clicables, campos de 44 px", async ({ page }) => {
      await page.goto("/demo");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const tabs = page.getByRole("tab");
      await expect(tabs).toHaveCount(5);
      for (let i = 0; i < 5; i++) {
        const t = tabs.nth(i);
        await t.scrollIntoViewIfNeeded();
        const b = (await t.boundingBox())!;
        expect(b.height, `pestaña ${i}`).toBeGreaterThanOrEqual(44);
        // El punto central lo recibe la propia pestaña: no la tapa ni la recorta otro elemento.
        expect(await t.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), `pestaña ${i} tapada`).toBe(true);
      }
      for (const [nombre, texto] of PESTANAS.slice(3)) {
        await page.getByRole("tab", { name: nombre }).click();
        await expect(page.getByRole("tabpanel")).toContainText(texto);
      }
      if (ancho <= 768) for (const id of ["nombre", "centro", "tipoCentro", "ciudad", "celular", "correo"]) {
        expect((await page.locator(`#${id}`).boundingBox())!.height, id).toBeGreaterThanOrEqual(44);
      }
    });
  });
}

test.describe("plataforma: mensaje largo sin espacios", () => {
  test("el botón Guardar queda dentro del viewport a 1280 px", async ({ browser, baseURL }) => {
    sql(`insert into "SolicitudDemo"(id,nombre,centro,"tipoCentro",ciudad,celular,correo,mensaje,"consentimientoEn","versionAviso") values ('e2e-demo-largo','QA','Centro Largo QA','CENTRO_RADIOLOGICO','X','3001234567','qa+largo${DOM}','${"x".repeat(200)}',now(),'2026-12-01');`);
    const ctx = await browser.newContext({ storageState: authFile("superadmin"), baseURL, viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await p.goto("/plataforma/solicitudes");
    const guardar = p.getByRole("row").filter({ hasText: "Centro Largo QA" }).getByRole("button", { name: "Guardar" });
    await expect(guardar).toBeInViewport();
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await ctx.close();
  });

  for (const ancho of [768, 1024, 1280]) {
    test(`a ${ancho} px Centro y Contacto no se aplastan`, async ({ browser, baseURL }) => {
      const ctx = await browser.newContext({ storageState: authFile("superadmin"), baseURL, viewport: { width: ancho, height: 900 } });
      const p = await ctx.newPage();
      await p.goto("/plataforma/solicitudes");
      const fila = p.getByRole("row").filter({ hasText: "Centro Largo QA" });
      const celdas = fila.getByRole("cell");
      expect((await celdas.first().boundingBox())!.width).toBeGreaterThanOrEqual(100); // Centro
      expect((await fila.getByRole("cell").filter({ has: p.locator('a[href^="mailto:"]') }).boundingBox())!.width).toBeGreaterThanOrEqual(100); // Contacto
      expect((await fila.boundingBox())!.height).toBeLessThan(300);
      expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await ctx.close();
    });
  }

  test("a 390 px el select de estado queda dentro de su celda", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ storageState: authFile("superadmin"), baseURL, viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto("/plataforma/solicitudes");
    const fila = p.getByRole("row").filter({ hasText: "Centro Largo QA" });
    const sel = (await fila.getByLabel(/Estado de la solicitud/).boundingBox())!;
    const celda = (await fila.getByRole("cell").last().boundingBox())!;
    expect(sel.x + sel.width).toBeLessThanOrEqual(celda.x + celda.width);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await ctx.close();
  });
});

test.describe("acceso a /plataforma", () => {
  test("sin sesión redirige a /ingresar", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ storageState: SIN_SESION, baseURL });
    const page = await ctx.newPage();
    await page.goto("/plataforma");
    await expect(page).toHaveURL(/\/ingresar/);
    await ctx.close();
  });

  const cabezas: { nombre: string; estado: (b: Browser, base: string) => Promise<string> }[] = [
    { nombre: "admin", estado: async () => authFile("admin") },
    { nombre: "doctor remitente", estado: async () => authFile("doctor") },
    { nombre: "recepcion", estado: (b, base) => sesionQa(b, "recepcion", base) },
    { nombre: "especialista", estado: (b, base) => sesionQa(b, "especialista", base) },
    { nombre: "recepcion laboratorio", estado: (b, base) => sesionQa(b, "recepcionLab", base) },
  ];
  for (const r of cabezas) {
    test(`${r.nombre}: 404 y la acción de cambio de estado no escribe`, async ({ browser, baseURL }) => {
      expect(accion).not.toBeNull();
      const base = baseURL ?? "http://localhost:8080";
      const ctx = await browser.newContext({ storageState: await r.estado(browser, base), baseURL: base });
      try {
        const page = await ctx.newPage();
        expect((await page.goto("/plataforma"))?.status()).toBe(404);
        const a = accion!;
        await ctx.request.post("/inicio", { headers: { "next-action": a.id, "content-type": a.tipo }, data: a.cuerpo.replace("CONTACTADA", "DESCARTADA") });
        expect(sql(`select estado from "SolicitudDemo" where correo='${correo("feliz")}';`)).toBe("CONTACTADA");
      } finally {
        await ctx.close();
      }
    });
  }
});

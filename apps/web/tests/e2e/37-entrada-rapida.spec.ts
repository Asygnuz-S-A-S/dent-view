import { expect, test, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import { authFile } from "./helpers";
import { sesionQa, sql, type RolQa } from "./qa-usuarios";

// Entrada rápida (L3): panel lateral de paciente y cita, autocompletar, paleta de comandos por rol y aislamiento.
test.describe.configure({ mode: "serial" });

const S = String(Date.now()).slice(-8);
const DOC1 = `37${S}1`;
const DOC2 = `37${S}2`;
const NOMBRE1 = `QA Paciente 37 ${S}`;
const NOMBRE2 = `QA Paciente 37b ${S}`;
let base = "";

async function pagina(browser: Browser, estado: string, extra: BrowserContextOptions = {}) {
  const ctx = await browser.newContext({ baseURL: base, storageState: estado, ...extra });
  return { ctx, page: await ctx.newPage() };
}
const comoQa = async (browser: Browser, rol: RolQa, extra?: BrowserContextOptions) => pagina(browser, await sesionQa(browser, rol, base), extra);

async function abrirPaleta(page: Page) {
  await page.keyboard.press("ControlOrMeta+k");
  const dlg = page.getByRole("dialog", { name: "Búsqueda global" });
  await expect(dlg).toBeVisible();
  return dlg;
}
const acciones = (dlg: ReturnType<Page["getByRole"]>) => dlg.getByRole("group", { name: "Acciones" }).getByRole("option").allInnerTexts();

test.beforeAll(({ baseURL }) => { base = baseURL!; });

test("recepción crea un paciente desde /inicio con solo los obligatorios, en un panel lateral", async ({ browser }) => {
  const { ctx, page } = await comoQa(browser, "recepcion");
  await page.goto("/inicio");
  await page.getByRole("button", { name: "Nuevo paciente" }).click();
  const dlg = page.getByRole("dialog", { name: "Nuevo paciente" });
  await expect(dlg).toHaveAttribute("data-side", "right");
  await expect(dlg.locator("details")).not.toHaveAttribute("open");
  await dlg.getByLabel("Número de documento").fill(DOC1);
  await dlg.getByLabel("Nombre completo").fill(NOMBRE1);
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Paciente creado")).toBeVisible();
  await expect(page.getByRole("button", { name: "Abrir ficha" })).toBeVisible();
  await expect(dlg).toBeHidden();
  await expect(page).toHaveURL(/\/inicio$/);

  // Desde /pacientes la fila aparece sin recargar.
  await page.goto(`/pacientes?q=${DOC2}`);
  await page.getByRole("button", { name: "Nuevo paciente" }).click();
  await page.getByLabel("Número de documento").fill(DOC2);
  await page.getByLabel("Nombre completo").fill(NOMBRE2);
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("row", { name: new RegExp(NOMBRE2) })).toBeVisible();
  await ctx.close();
});

test("cerrar el panel con datos escritos pide confirmación y el foco vuelve al botón", async ({ browser }) => {
  const { ctx, page } = await comoQa(browser, "recepcion");
  await page.goto("/inicio");
  const abrir = page.getByRole("button", { name: "Nuevo paciente" });
  await abrir.click();
  const dlg = page.getByRole("dialog", { name: "Nuevo paciente" });
  await dlg.getByLabel("Nombre completo").fill("QA Borrador");
  await page.keyboard.press("Escape");
  const conf = page.getByRole("alertdialog", { name: "¿Descartar lo escrito?" });
  await expect(conf).toBeVisible();
  await conf.getByRole("button", { name: "Volver" }).click();
  await expect(conf).toBeHidden();
  await expect(dlg.getByLabel("Nombre completo")).toHaveValue("QA Borrador");
  await page.keyboard.press("Escape");
  await conf.getByRole("button", { name: "Descartar" }).click();
  await expect(dlg).toBeHidden();
  await expect(abrir).toBeFocused();
  await ctx.close();
});

test("un error de validación se anuncia con aria-invalid y aria-describedby", async ({ browser }) => {
  const { ctx, page } = await comoQa(browser, "recepcion");
  await page.goto("/inicio");
  await page.getByRole("button", { name: "Nuevo paciente" }).click();
  const dlg = page.getByRole("dialog", { name: "Nuevo paciente" });
  await dlg.getByLabel("Número de documento").fill(`37${S}9`);
  await dlg.getByLabel("Nombre completo").fill("Al");
  await dlg.getByRole("button", { name: "Guardar" }).click();
  const nombre = dlg.getByLabel("Nombre completo");
  await expect(nombre).toHaveAttribute("aria-invalid", "true");
  const alerta = dlg.getByRole("alert").filter({ hasText: "Escribe el nombre completo" });
  await expect(alerta).toBeVisible();
  await expect(nombre).toHaveAttribute("aria-describedby", (await alerta.getAttribute("id"))!);
  await ctx.close();
});

test("recepción agenda desde /inicio en tres interacciones", async ({ browser }) => {
  const { ctx, page } = await comoQa(browser, "recepcion");
  const hoy = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
  await page.clock.setFixedTime(new Date(`${hoy}T13:00:00Z`)); // 08:00 en Bogotá: queda hueco libre
  await page.goto("/inicio");
  await page.getByRole("link", { name: "Nueva cita" }).click(); // 1
  const dlg = page.getByRole("dialog", { name: "Nueva cita" });
  await expect(page.getByPlaceholder("Nombre o documento")).toBeVisible();
  await page.keyboard.type(DOC1); // 2
  await page.keyboard.press("Enter");
  await dlg.getByRole("button", { name: "Guardar" }).click(); // 3
  await expect(page.getByText("Cita creada")).toBeVisible();
  await ctx.close();
});

test("admin crea una orden con autocompletar de paciente, doctor y servicio", async ({ browser }) => {
  const doctor = sql(`SELECT u.name FROM "Member" m JOIN "User" u ON u.id=m."userId" JOIN "Organization" o ON o.id=m."organizationId" WHERE o.slug='radex-demo' AND m.role='doctor_remitente' ORDER BY u.name LIMIT 1;`);
  const { ctx, page } = await pagina(browser, authFile("admin"));
  await page.goto("/ordenes/nueva");
  await page.getByRole("combobox", { name: "Paciente" }).click();
  await page.keyboard.type(DOC1);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Paciente" })).toContainText(NOMBRE1.toLowerCase());
  await page.getByRole("combobox", { name: "Doctor remitente" }).click();
  await page.getByPlaceholder("Nombre del doctor").fill(doctor.split(" ").pop()!);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Doctor remitente" })).toContainText(doctor.toLowerCase());
  await page.getByLabel("Buscar servicio").fill("panor");
  await expect(page.getByRole("checkbox", { name: "Panorámica", exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Tomografía 1 zona", exact: true })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Panorámica", exact: true }).check();
  await page.getByLabel("Buscar servicio").fill("");
  await page.getByRole("checkbox", { name: "Tomografía 1 zona", exact: true }).check();
  await expect(page.getByRole("complementary")).toContainText("$ 175.000"); // con la tarifa del doctor elegido; el filtro no desmarcó la Panorámica
  await page.getByRole("button", { name: "Crear orden" }).click();
  await expect(page).toHaveURL(/\/ordenes\/(?!nueva)[^/]+$/);
  await ctx.close();
});

test("la paleta muestra solo las acciones y destinos del rol", async ({ browser }) => {
  // Admin
  let s = await pagina(browser, authFile("admin"));
  await s.page.goto("/inicio");
  await expect(s.page.getByRole("button", { name: "Buscar pacientes y órdenes" })).toBeVisible();
  let dlg = await abrirPaleta(s.page);
  expect(await acciones(dlg)).toEqual(["Nuevo paciente", "Nueva cita", "Nueva orden"]);
  await expect(dlg.getByRole("option", { name: "Reportes" })).toHaveCount(1);
  await s.ctx.close();
  // Recepción: sin destinos de admin
  s = await comoQa(browser, "recepcion");
  await s.page.goto("/inicio");
  await s.page.getByRole("button", { name: "Buscar pacientes y órdenes" }).click();
  dlg = s.page.getByRole("dialog", { name: "Búsqueda global" });
  expect(await acciones(dlg)).toEqual(["Nuevo paciente", "Nueva cita", "Nueva orden"]);
  await expect(dlg.getByRole("option", { name: "Reportes" })).toHaveCount(0);
  await expect(dlg.getByRole("option", { name: "Usuarios del centro" })).toHaveCount(0);
  await s.ctx.close();
  // Especialista: solo agenda
  s = await comoQa(browser, "especialista");
  await s.page.goto("/inicio");
  dlg = await abrirPaleta(s.page);
  expect(await acciones(dlg)).toEqual(["Nueva cita"]);
  await s.ctx.close();
  // Remitente: solo orden y sin Agenda
  s = await pagina(browser, authFile("doctor"));
  await s.page.goto("/inicio");
  dlg = await abrirPaleta(s.page);
  expect(await acciones(dlg)).toEqual(["Nueva orden"]);
  await expect(dlg.getByRole("option", { name: "Agenda" })).toHaveCount(0);
  await s.ctx.close();
  // Laboratorio: sin agenda
  s = await comoQa(browser, "recepcionLab");
  await s.page.goto("/inicio");
  dlg = await abrirPaleta(s.page);
  expect(await acciones(dlg)).not.toContain("Nueva cita");
  await s.ctx.close();
});

test("«Nuevo paciente» de la paleta abre el panel sin navegar", async ({ browser }) => {
  const { ctx, page } = await pagina(browser, authFile("admin"));
  await page.goto("/agenda");
  const dlg = await abrirPaleta(page);
  await dlg.getByRole("option", { name: "Nuevo paciente" }).click();
  await expect(page.getByRole("dialog", { name: "Nuevo paciente" })).toBeVisible();
  await expect(page).toHaveURL(/\/agenda$/);
  await ctx.close();
});

test("otro centro no encuentra el paciente, ni en el autocompletar ni en la paleta", async ({ browser }) => {
  const { ctx, page } = await pagina(browser, authFile("admin2"));
  await page.goto("/ordenes/nueva");
  await page.getByRole("combobox", { name: "Paciente" }).click();
  await page.getByPlaceholder("Nombre o documento").fill(DOC1);
  await expect(page.getByText("Sin resultados.")).toBeVisible();
  await expect(page.getByRole("option").filter({ hasText: DOC1 })).toHaveCount(0);
  await page.keyboard.press("Escape");
  const dlg = await abrirPaleta(page);
  await dlg.getByPlaceholder("Paciente, documento o n.º de orden").fill(DOC1);
  await expect(dlg.getByText("Sin resultados.")).toBeVisible();
  await ctx.close();
});

test("el remitente no encuentra pacientes ajenos", async ({ browser }) => {
  const { ctx, page } = await pagina(browser, authFile("doctor"));
  await page.goto("/ordenes/nueva");
  await page.getByRole("combobox", { name: "Paciente" }).click();
  await page.getByPlaceholder("Nombre o documento").fill(DOC2);
  // cmdk filtra por coincidencia difusa: puede asomar un paciente propio (DOC1 tiene orden de este doctor), nunca el ajeno.
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(page.getByRole("option").filter({ hasText: DOC2 })).toHaveCount(0);
  await ctx.close();
});

test("390 px en modo oscuro: panel desde abajo, sin scroll horizontal y Guardar visible", async ({ browser }) => {
  const { ctx, page } = await comoQa(browser, "recepcion", { viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  await page.goto("/inicio");
  await page.getByRole("button", { name: "Nuevo paciente" }).click();
  const dlg = page.getByRole("dialog", { name: "Nuevo paciente" });
  await expect(dlg).toHaveAttribute("data-side", "bottom");
  await dlg.getByLabel("Nombre completo").focus();
  await expect(dlg.getByRole("button", { name: "Guardar" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await ctx.close();
});

test("cita: el foco vuelve al disparador, el combobox conserva el foco, Más datos no se pliega y Cancelar pide confirmar", async ({ browser }) => {
  const { ctx, page } = await comoQa(browser, "recepcion");
  await page.goto("/agenda");
  const nueva = page.getByRole("button", { name: "Nueva cita" });
  await nueva.click();
  const dlg = page.getByRole("dialog", { name: "Nueva cita" });
  await page.keyboard.type(DOC1);
  await page.keyboard.press("Enter");
  await expect(dlg.getByRole("combobox", { name: "Paciente" })).toBeFocused();
  // «Más datos» sigue abierto al vaciar las notas.
  await dlg.getByText("Más datos").click();
  await dlg.getByLabel("Notas").fill("x");
  await dlg.getByLabel("Notas").fill("");
  await expect(dlg.getByLabel("Notas")).toBeVisible();
  // Cancelar con datos pide confirmación.
  await dlg.getByRole("button", { name: "Cancelar" }).click();
  const conf = page.getByRole("alertdialog", { name: "¿Descartar lo escrito?" });
  await expect(conf).toBeVisible();
  await conf.getByRole("button", { name: "Descartar" }).click();
  await expect(dlg).toBeHidden();
  await expect(nueva).toBeFocused();
  // Esc sin cambios también devuelve el foco a la franja que abrió el panel.
  const franja = page.getByRole("button", { name: /^Agendar en .* a las 10:00/ }).first();
  await franja.click();
  await expect(dlg).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dlg).toBeHidden();
  await expect(franja).toBeFocused();
  await ctx.close();
});

test("paciente: Cancelar con datos pide confirmación", async ({ browser }) => {
  const { ctx, page } = await comoQa(browser, "recepcion");
  await page.goto("/inicio");
  const abrir = page.getByRole("button", { name: "Nuevo paciente" });
  await abrir.click();
  const dlg = page.getByRole("dialog", { name: "Nuevo paciente" });
  await dlg.getByLabel("Nombre completo").fill("QA Borrador");
  await dlg.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("alertdialog", { name: "¿Descartar lo escrito?" })).toBeVisible();
  await ctx.close();
});

test("la paleta abierta con el botón devuelve el foco al botón al cerrar con Esc", async ({ browser }) => {
  const { ctx, page } = await comoQa(browser, "recepcion");
  await page.goto("/inicio");
  const boton = page.getByRole("button", { name: "Buscar pacientes y órdenes" });
  await boton.click();
  await expect(page.getByRole("dialog", { name: "Búsqueda global" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Búsqueda global" })).toBeHidden();
  await expect(boton).toBeFocused();
  await ctx.close();
});

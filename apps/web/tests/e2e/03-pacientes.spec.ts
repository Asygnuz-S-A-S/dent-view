import { expect, test } from "@playwright/test";
import { abrirPestana, authFile, guardarEstado, leerEstado } from "./helpers";
import { sesionQa, sql } from "./qa-usuarios";

test.use({ storageState: authFile("admin") });
test.describe.configure({ mode: "serial" });

test("crear paciente nuevo, buscarlo y abrir su ficha", async ({ page }) => {
  const doc = String(Date.now()).slice(-10);
  const nombre = `QA Paciente ${doc}`;
  await page.goto("/pacientes");
  await page.getByRole("button", { name: "Nuevo paciente" }).click();
  const dlg = page.getByRole("dialog", { name: "Nuevo paciente" });
  await dlg.getByLabel("Número de documento").fill(doc);
  await dlg.getByLabel("Nombre completo").fill(nombre);
  await dlg.getByLabel("Celular").fill("3001112233");
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Abrir ficha" }).click(); // el alta se queda en la pantalla y ofrece abrir la ficha
  await page.mouse.move(0, 0); // el puntero sobre un aviso pausa sus temporizadores y taparía clics posteriores
  await expect(page).toHaveURL(/\/pacientes\/[^/]+$/);
  const pacienteId = page.url().split("/").pop()!;
  guardarEstado({ doc, nombre, pacienteId });
  await expect(page.getByRole("heading", { level: 1, name: nombre })).toBeVisible();

  await page.goto("/pacientes");
  await page.getByRole("textbox", { name: "Buscar paciente" }).fill(doc);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`q=${doc}`));
  await expect(page.getByRole("row", { name: new RegExp(nombre, "i") })).toBeVisible();
  await page.getByRole("link", { name: `Ver ficha de ${nombre}` }).click();
  await expect(page).toHaveURL(new RegExp(pacienteId));
});

test("la fila abre la ficha; el menú y el texto seleccionado no; Cmd/Ctrl abre otra pestaña", async ({ page, context }) => {
  const { doc, nombre, pacienteId } = leerEstado();
  const lista = `/pacientes?q=${doc}`;
  const ficha = new RegExp(`/pacientes/${pacienteId}$`);
  await page.goto(lista);
  const celda = page.getByRole("row", { name: new RegExp(nombre!, "i") }).getByRole("cell", { name: `CC ${doc}` });
  const sigueEnLista = async () => {
    await page.waitForTimeout(500); // una navegación indebida tarda en reflejarse en la URL
    expect(page.url()).toContain(lista);
  };

  const [otra] = await Promise.all([context.waitForEvent("page"), celda.click({ modifiers: ["ControlOrMeta"] })]);
  await expect(otra).toHaveURL(ficha);
  await otra.close();
  await sigueEnLista();

  const caja = (await celda.boundingBox())!;
  await page.mouse.move(caja.x + 6, caja.y + caja.height / 2);
  await page.mouse.down();
  await page.mouse.move(caja.x + caja.width - 6, caja.y + caja.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.getSelection()!.toString())).not.toBe("");
  await sigueEnLista();
  await page.evaluate(() => window.getSelection()!.removeAllRanges());

  // El menú va en un portal: ni su fondo ni sus opciones deben abrir la ficha.
  await page.getByRole("button", { name: `Más acciones para ${nombre}` }).click();
  await page.getByRole("menu").click({ position: { x: 40, y: 2 } });
  await sigueEnLista();
  await page.getByRole("menuitem", { name: "Agendar" }).click();
  await expect(page).toHaveURL(new RegExp(`/agenda\\?paciente=${pacienteId}`));

  await page.goto(lista);
  await celda.click();
  await expect(page).toHaveURL(ficha);
});

/** Odontograma, plan y notas clínicas viven en el módulo clínico (secundario). */
async function abrirClinico(page: import("@playwright/test").Page, sub: string | RegExp) {
  await abrirPestana(page, /Módulo clínico/);
  await page.getByRole("tab", { name: sub }).click();
}

test.describe("ficha del paciente", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/pacientes/${leerEstado().pacienteId}`);
  });

  test("abre en Contactos y equipo y el documento está en los datos del tablero", async ({ page }) => {
    await expect(page.getByRole("tab", { name: "Contactos y equipo" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("main").getByText(`CC ${leerEstado().doc}`, { exact: true })).toBeVisible();
  });

  test("odontograma: marcar un diente", async ({ page }) => {
    await abrirClinico(page, "Odontograma");
    await page.getByRole("radio", { name: "Caries" }).click();
    const resp = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/pacientes/"));
    await page.getByRole("tabpanel", { name: "Odontograma" }).getByRole("option", { name: "Tooth 16" }).click();
    expect((await resp).status()).toBe(200);
    // El estado persiste tras recargar.
    await page.reload();
    await abrirClinico(page, "Odontograma");
    await expect(page.getByRole("tabpanel", { name: "Odontograma" }).getByRole("option", { name: "Tooth 16" })).toHaveCSS("color", "rgb(220, 38, 38)"); // color de la condición "caries"
  });

  test("notas clínicas: agregar nota", async ({ page }) => {
    await abrirClinico(page, /Notas clínicas/);
    const texto = `Nota QA ${Date.now()}`;
    await page.getByRole("textbox", { name: "Nueva nota clínica" }).fill(texto);
    await page.getByRole("button", { name: "Agregar nota" }).click();
    await expect(page.getByText(texto)).toBeVisible();
    await expect(page.getByRole("tab", { name: "Notas clínicas (1)" })).toBeVisible();
  });

  test("notas clínicas: no se editan; corregir crea una nota nueva que cita la anterior", async ({ page }) => {
    await abrirClinico(page, /Notas clínicas/);
    await expect(page.getByRole("tabpanel", { name: /Notas clínicas/ }).getByRole("button", { name: "Editar" })).toHaveCount(0);
    const corr = `Corrección QA ${Date.now()}`;
    await page.getByRole("button", { name: "Corregir" }).first().click();
    await page.getByRole("textbox", { name: "Texto de la corrección" }).fill(corr);
    await page.getByRole("button", { name: "Guardar corrección" }).click();
    await expect(page.getByText(new RegExp(`^\\[Corrige la nota del .+\\] ${corr}$`))).toBeVisible();
    await expect(page.getByRole("tab", { name: "Notas clínicas (2)" })).toBeVisible();
  });

  test("plan de tratamiento: agregar ítem", async ({ page }) => {
    await abrirClinico(page, /Plan de tratamiento/);
    await page.getByRole("spinbutton", { name: "Diente (FDI)" }).fill("16");
    const valor = page.getByRole("textbox", { name: "Valor (COP)" });
    await valor.fill("150000");
    await expect(valor).toHaveValue("150.000"); // InputMoneda: separador de miles
    await page.getByRole("textbox", { name: "Descripción" }).fill("Resina oclusal QA");
    await page.getByRole("button", { name: "Agregar" }).click();
    await expect(page.getByText("Resina oclusal QA")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Plan de tratamiento (1)" })).toBeVisible();
  });

  test("historia clínica: guardar antecedentes", async ({ page }) => {
    await abrirPestana(page, "Historia clínica");
    await page.getByRole("checkbox", { name: "Claustrofobia" }).click();
    await page.getByRole("button", { name: "Guardar antecedentes" }).click();
    await expect(page.getByText(/guardad/i).first()).toBeVisible();
    await page.reload();
    await abrirPestana(page, "Historia clínica");
    await expect(page.getByRole("checkbox", { name: "Claustrofobia" })).toBeChecked();
  });
});

// L6: pestañas por perfil y M5 sobre el HTML de la ficha. Datos propios con sufijo, borrados al final.
test.describe("pestañas por perfil y M5", () => {
  const S = String(Date.now()).slice(-8);
  const MARCAS = [`QA-L6-NOTA-${S}`, `QA-L6-ALERGIA-${S}`];
  const ids = { radex: `q6r${S}`, odonto: `q6o${S}` };
  let base = "";
  const q = (slug: string) => sql(`select id from "Organization" where slug='${slug}';`);
  const nuevo = (clave: keyof typeof ids, org: string) =>
    `insert into "Persona"(id,"tipoDocumento","numeroDocumento",nombre) values ('p${ids[clave]}','CC','6${S}${clave}','QA6 ${clave} ${S}');
     insert into "PacienteTenant"(id,"organizationId","personaId",nombre) values ('${ids[clave]}','${org}','p${ids[clave]}','QA6 ${clave} ${S}');`;

  test.beforeAll(({}, info) => {
    base = info.project.use.baseURL!;
    const [radex, odonto] = [q("radex-demo"), q("qa-odonto")];
    const doctor2 = sql(`select id from "User" where email='qa-doctor2@radex.demo';`);
    sql(`${nuevo("radex", radex)} ${nuevo("odonto", odonto)}
      insert into "NotaClinica"(id,"pacienteId",texto) values ('n6${S}','${ids.radex}','${MARCAS[0]}');
      insert into "AlergiaPaciente"(id,"organizationId","pacienteId",nombre,gravedad) values ('a6${S}','${radex}','${ids.radex}','${MARCAS[1]}','ALTA');
      insert into "Orden"(id,"organizationId",numero,"pacienteId","doctorRemitenteId",estado,"actualizadoEn")
        select 'o6${S}','${radex}',coalesce(max(numero),0)+1,'${ids.radex}','${doctor2}','SOLICITADA',now() from "Orden" where "organizationId"='${radex}';`);
  });
  test.afterAll(() => {
    sql(`delete from "Orden" where id='o6${S}'; delete from "AlergiaPaciente" where id='a6${S}'; delete from "NotaClinica" where id='n6${S}';
      delete from "PacienteTenant" where id in ('${ids.radex}','${ids.odonto}'); delete from "Persona" where id in ('p${ids.radex}','p${ids.odonto}');`);
  });

  const conRol = async (browser: import("@playwright/test").Browser, rol: "recepcion" | "especialista" | "especialistaOdonto" | "doctor2", fn: (c: import("@playwright/test").BrowserContext) => Promise<void>) => {
    const c = await browser.newContext({ storageState: await sesionQa(browser, rol, base), baseURL: base });
    try { await fn(c); } finally { await c.close(); }
  };
  const nombres = (page: import("@playwright/test").Page) => page.getByRole("tablist", { name: "Secciones del paciente" }).getByRole("tab").allInnerTexts();

  test("especialista odontológico: Historia clínica y Evolución primero, con flechas y ?tab=", async ({ browser }) => {
    await conRol(browser, "especialistaOdonto", async (c) => {
      const page = await c.newPage();
      await page.goto(`/pacientes/${ids.odonto}`);
      const tabs = page.getByRole("tablist", { name: "Secciones del paciente" }).getByRole("tab");
      await expect(tabs.nth(0)).toHaveText("Historia clínica");
      await expect(tabs.nth(1)).toHaveText("Evolución");
      await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
      await tabs.nth(0).focus();
      await page.keyboard.press("ArrowRight");
      await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
      await expect(page).toHaveURL(/tab=evolucion/);
      await page.keyboard.press("End");
      await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
    });
  });

  test("recepción: Contactos y equipo, Órdenes, Cartera primero y sin contenido clínico en el HTML", async ({ browser }) => {
    await conRol(browser, "recepcion", async (c) => {
      const page = await c.newPage();
      await page.goto(`/pacientes/${ids.radex}`);
      const t = await nombres(page);
      expect(t[0]).toBe("Contactos y equipo"); expect(t[1]).toMatch(/^Órdenes/); expect(t[2]).toMatch(/^Cartera/);
      const html = await (await c.request.get(`/pacientes/${ids.radex}`)).text();
      for (const m of [...MARCAS, "Historia clínica", "Evolución", "Módulo clínico"]) expect(html, m).not.toContain(m);
    });
  });

  test("especialista (control positivo) ve la marca de alergia; doctor remitente no ve marcas ni más de 3 pestañas", async ({ browser }) => {
    await conRol(browser, "especialista", async (c) => {
      expect(await (await c.request.get(`/pacientes/${ids.radex}`)).text()).toContain(MARCAS[1]);
    });
    await conRol(browser, "doctor2", async (c) => {
      const page = await c.newPage();
      await page.goto(`/pacientes/${ids.radex}`);
      await expect(page.getByRole("tab")).toHaveCount(3);
      const html = await (await c.request.get(`/pacientes/${ids.radex}`)).text();
      for (const m of MARCAS) expect(html, m).not.toContain(m);
    });
  });
});

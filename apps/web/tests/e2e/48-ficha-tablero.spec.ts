import { expect, test, type Browser, type BrowserContext } from "@playwright/test";
import { abrirPestana, authFile, CBCT_UID } from "./helpers";
import { sesionQa, sql } from "./qa-usuarios";

// Tablero de la ficha: quién ve la imagen y lo clínico, consulta del odontograma y secciones por teclado.
// Datos propios con sufijo; el estudio CBCT de la demo se presta al paciente de prueba y se devuelve al final.
test.describe.configure({ mode: "serial" });

const S = String(Date.now()).slice(-8);
const ID = `q48${S}`;
const MARCAS = [`QA48-EVO-${S}`, `QA48-IMP-${S}`, `QA48-COND-${S}`];
const [EVO, IMPRESION, CONDICION] = MARCAS as [string, string, string];
const DIRECCION = `QA48-DIR-${S}`;
let base = "";
let estudio = "", pacienteOriginal = "", doctorOriginal = "";

test.beforeAll(({}, info) => {
  base = info.project.use.baseURL!;
  const org = sql(`select id from "Organization" where slug='radex-demo';`);
  const doctor2 = sql(`select id from "User" where email='qa-doctor2@radex.demo';`);
  [estudio, pacienteOriginal, doctorOriginal] = sql(`select id,"pacienteId","doctorRemitenteId" from "Estudio" where "studyInstanceUid"='${CBCT_UID}';`).split("|") as [string, string, string];
  sql(`insert into "Persona"(id,"tipoDocumento","numeroDocumento",nombre) values ('p${ID}','CC','48${S}','QA48 ${S}');
    insert into "PacienteTenant"(id,"organizationId","personaId",nombre,direccion,"fechaNacimiento") values ('${ID}','${org}','p${ID}','QA48 ${S}','${DIRECCION}','1990-05-17');
    insert into "Orden"(id,"organizationId",numero,"pacienteId","doctorRemitenteId",estado,"actualizadoEn")
      select 'o${ID}','${org}',coalesce(max(numero),0)+1,'${ID}','${doctor2}','SOLICITADA',now() from "Orden" where "organizationId"='${org}';
    insert into "CondicionDental"(id,"pacienteId",diente,condicion) values ('c${ID}','${ID}',16,'${CONDICION}');
    insert into "Informe"(id,"organizationId","grupoId",estado,"pacienteId",impresion,"emitidoEn","actualizadoEn") values ('i${ID}','${org}','g${ID}','EMITIDO','${ID}','${IMPRESION}',now(),now());
    insert into "EvolucionClinica"(id,"organizationId","pacienteId",folio,hallazgos,"firmanteId","firmanteNombre","hashContenido","metodoFirma")
      values ('e${ID}','${org}','${ID}',1,'${EVO}','${doctor2}','QA48','qa48','CLAVE');
    update "Estudio" set "pacienteId"='${ID}', "doctorRemitenteId"='${doctor2}' where id='${estudio}';`);
});

test.afterAll(() => {
  const o = (v: string) => (v ? `'${v}'` : "null");
  sql(`update "Estudio" set "pacienteId"=${o(pacienteOriginal)}, "doctorRemitenteId"=${o(doctorOriginal)} where id='${estudio}';
    delete from "Evento" where "pacienteId"='${ID}';
    delete from "EvolucionClinica" where id='e${ID}';
    delete from "Informe" where id='i${ID}';
    delete from "CondicionDental" where "pacienteId"='${ID}';
    delete from "Orden" where id='o${ID}';
    delete from "PacienteTenant" where id='${ID}';
    delete from "Persona" where id='p${ID}';`);
});

const con = async (browser: Browser, estado: string, fn: (c: BrowserContext) => Promise<void>) => {
  const c = await browser.newContext({ storageState: estado, baseURL: base });
  try { await fn(c); } finally { await c.close(); }
};

test("captura: doctor propio 200 y sin dirección ni nacimiento; ajeno y otro centro 404; recepción 403", async ({ browser }) => {
  const ruta = `/api/estudios/${estudio}/captura`;
  await con(browser, await sesionQa(browser, "doctor2", base), async (c) => {
    const r = await c.request.get(ruta);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toBe("image/jpeg");
    expect(r.headers()["cache-control"]).toContain("no-store");
    const html = await (await c.request.get(`/pacientes/${ID}`)).text();
    for (const m of [DIRECCION, "17/05/1990", "1990-05-17"]) expect(html, m).not.toContain(m);
    const page = await c.newPage();
    await page.goto(`/pacientes/${ID}`);
    await expect(page.getByText(/^Faltan:/)).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Imagen del paciente" }).getByText("Corte axial central", { exact: true })).toBeVisible();
    expect(sql(`select detalle->>'estudioId' from "Evento" where "pacienteId"='${ID}' and tipo='acceso.ficha' limit 1;`)).toBe(estudio);
  });
  await con(browser, await sesionQa(browser, "recepcion", base), async (c) => expect((await c.request.get(ruta)).status(), "recepción").toBe(403));
  for (const estado of [authFile("doctor"), authFile("admin2")]) {
    await con(browser, estado, async (c) => expect((await c.request.get(ruta)).status(), estado).toBe(404));
  }
});

test("recepción no recibe contenido clínico ni la URL de la captura", async ({ browser }) => {
  const captura = `/api/estudios/${estudio}/captura`;
  await con(browser, await sesionQa(browser, "especialista", base), async (c) => {
    const html = await (await c.request.get(`/pacientes/${ID}`)).text();
    for (const m of [IMPRESION, CONDICION, captura]) expect(html, m).toContain(m); // control positivo (centro radiológico)
  });
  await con(browser, await sesionQa(browser, "recepcion", base), async (c) => {
    const html = await (await c.request.get(`/pacientes/${ID}`)).text();
    for (const m of [...MARCAS, captura]) expect(html, m).not.toContain(m);
  });
});

test("consultar un diente no guarda nada, Escape lo deshace y sin movimiento no hay desenfoque", async ({ browser }) => {
  await con(browser, await sesionQa(browser, "especialista", base), async (c) => {
    const page = await c.newPage();
    await page.goto(`/pacientes/${ID}`);
    await page.waitForLoadState("networkidle");
    let posts = 0;
    page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/pacientes/")) posts++; });
    const diente = page.getByRole("option", { name: "Tooth 16" });
    const otro = page.getByRole("option", { name: "Tooth 11" });
    await diente.click();
    await expect(diente).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText(`Diente 16: ${CONDICION}`)).toBeVisible();
    await expect(otro).toHaveCSS("filter", "blur(2px)");
    await page.keyboard.press("Escape");
    await expect(diente).toHaveAttribute("aria-selected", "false");
    await expect(otro).toHaveCSS("filter", "none");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await diente.focus();
    await page.keyboard.press("Enter");
    await expect(diente).toHaveAttribute("aria-selected", "true");
    await expect(otro).toHaveCSS("filter", "none");
    await page.getByRole("button", { name: "Quitar selección" }).click();
    await expect(diente).toHaveAttribute("aria-selected", "false");
    expect(posts).toBe(0);
  });
});

test("todas las secciones se alcanzan con teclado", async ({ browser }) => {
  await con(browser, await sesionQa(browser, "especialista", base), async (c) => {
    const page = await c.newPage();
    await page.goto(`/pacientes/${ID}`);
    await page.waitForLoadState("networkidle");
    const tabs = page.getByRole("tablist", { name: "Secciones del paciente" }).getByRole("tab");
    await expect(tabs).toHaveCount(5);
    await tabs.first().focus();
    for (let i = 1; i < 5; i++) {
      await page.keyboard.press("ArrowRight");
      await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
    }
    const mas = page.getByRole("button", { name: "Más secciones" });
    await mas.focus();
    await page.keyboard.press("Enter");
    const resto = await page.getByRole("menuitem").allInnerTexts();
    expect(resto.length).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    for (const nombre of resto) {
      await mas.focus();
      await page.keyboard.press("Enter");
      await page.getByRole("menuitem", { name: nombre, exact: true }).focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("tab", { name: nombre, exact: true })).toHaveAttribute("aria-selected", "true");
    }
    // El acceso desde el tablero cambia de sección sin navegar y lleva el foco a las pestañas.
    await abrirPestana(page, "Contactos y equipo");
    await page.getByRole("button", { name: "Ver todas las órdenes" }).press("Enter");
    await expect(page).toHaveURL(/tab=ordenes/);
    await expect(page.locator("#secciones")).toBeFocused();
  });
});

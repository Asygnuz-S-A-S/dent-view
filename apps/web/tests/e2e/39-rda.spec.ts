import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import { expect as esperar, test, type Page } from "@playwright/test";
import { hashEvolucion } from "../../src/lib/evolucion-hash";
import { validarRda } from "../../src/lib/rda/validar";
import { authFile } from "./helpers";
import { sesionQa, sql } from "./qa-usuarios";

// Exportación del RDA (FHIR R4): descarga validada, faltantes, permisos y aislamiento.
// Cambia el tipo de centro y el código del prestador de radex-demo durante el spec y los restaura; datos ficticios (prefijo "QA rda").
const expect = esperar.configure({ timeout: 30_000 });
test.describe.configure({ mode: "serial", timeout: 180_000 });

const SUF = String(Date.now()).slice(-7);
const SCRATCH = process.env.EVIDENCIAS_E39 ?? "test-results/e39";
const HALLAZGO = "Hallazgo ficticio QA RDA <script>x</script>";
let org = "", tipoOriginal = "", prestadorOriginal = "", teniaFact = false;
let pacienteId = "", personaId = "", ordenId = "", evA = "", evB = "", borrador = "";

const eventos = (tipo: string) => Number(sql(`select count(*) from "Evento" where "pacienteId"='${pacienteId}' and tipo='${tipo}'`));
const urlOrden = () => `/ordenes/${ordenId}?tab=evolucion`;
const SESION_ESP = "tests/e2e/.auth/qa-especialista.json";
const SESION_REC = "tests/e2e/.auth/qa-recepcion.json";
const SESION_ODONTO = "tests/e2e/.auth/qa-esp-odonto.json";
const SESION_DOC = "tests/e2e/.auth/qa-doctor2.json";
const sinDesborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

function insertarEvolucion(id: string, folio: number, diagnosticos: unknown, firmanteId: string) {
  const firmadaEn = new Date("2026-11-20T15:00:00.000Z");
  const c = { organizationId: org, pacienteId, folio, ordenId, citaId: null, plantillaId: null, plantillaVersion: null, motivoConsulta: "Motivo QA", hallazgos: HALLAZGO, procedimiento: null,
    diagnosticosCie10: diagnosticos, plan: null, indicaciones: null, proximaCita: null, odontogramaSnapshot: null, firmanteId, firmanteNombre: "QA Especialista", firmanteTarjeta: "TP-QA", firmadaEn };
  const h = hashEvolucion(c);
  sql(`insert into "EvolucionClinica"(id,"organizationId","pacienteId",folio,"ordenId","motivoConsulta",hallazgos,"diagnosticosCie10","firmanteId","firmanteNombre","firmanteTarjeta","hashContenido","metodoFirma","firmadaEn")
       values ('${id}','${org}','${pacienteId}',${folio},'${ordenId}','Motivo QA','${HALLAZGO}','${JSON.stringify(diagnosticos)}'::jsonb,'${firmanteId}','QA Especialista','TP-QA','${h}','CLAVE','2026-11-20T15:00:00.000Z');`);
}

test.beforeAll(async ({ browser, baseURL }) => {
  fs.mkdirSync(SCRATCH, { recursive: true });
  org = sql(`select id from "Organization" where slug='radex-demo'`);
  tipoOriginal = sql(`select "tipoCentro" from "ConfigCentro" where "organizationId"='${org}'`);
  teniaFact = sql(`select count(*) from "ConfigFacturacion" where "organizationId"='${org}'`) === "1";
  prestadorOriginal = teniaFact ? sql(`select coalesce("codigoPrestador",'') from "ConfigFacturacion" where "organizationId"='${org}'`) : "";
  sql(`update "ConfigCentro" set "tipoCentro"='CENTRO_ODONTOLOGICO' where "organizationId"='${org}'`);
  sql(`insert into "ConfigFacturacion"("organizationId","codigoPrestador","actualizadoEn") values ('${org}','110010000101',now()) on conflict ("organizationId") do update set "codigoPrestador"='110010000101'`);
  await sesionQa(browser, "especialista", baseURL!);
  await sesionQa(browser, "recepcion", baseURL!);
  await sesionQa(browser, "especialistaOdonto", baseURL!);
  await sesionQa(browser, "doctor2", baseURL!);
  const esp = sql(`select id from "User" where email='qa-especialista@radex.demo'`);
  personaId = `qardaper${SUF}`; pacienteId = `qardapac${SUF}`; ordenId = `qardaord${SUF}`; evA = `qardaeva${SUF}`; evB = `qardaevb${SUF}`; borrador = `qardabor${SUF}`;
  sql(`insert into "Persona"(id,"tipoDocumento","numeroDocumento",nombre) values ('${personaId}','CC','QARDA${SUF}','QA rda ${SUF}');
       insert into "PacienteTenant"(id,"organizationId","personaId",nombre,sexo) values ('${pacienteId}','${org}','${personaId}','QA rda ${SUF}','M');
       insert into "Orden"(id,"organizationId",numero,"pacienteId","actualizadoEn") select '${ordenId}','${org}',coalesce(max(numero),0)+1,'${pacienteId}',now() from "Orden" where "organizationId"='${org}';
       insert into "OrdenItem"(id,"ordenId",nombre,precio,"codigoCups") values ('qardait${SUF}','${ordenId}','Consulta QA',1000,'890203');
       insert into "BorradorEvolucion"(id,"organizationId","pacienteId","autorId",contenido,"actualizadoEn") values ('${borrador}','${org}','${pacienteId}','${esp}','{}'::jsonb,now());`);
  insertarEvolucion(evA, 1, [{ codigo: "K021", descripcion: "Caries de la dentina" }], esp);
  insertarEvolucion(evB, 2, [], esp);
});

test.afterAll(() => {
  sql(`delete from "Evento" where "pacienteId"='${pacienteId}';
       delete from "EvolucionClinica" where "pacienteId"='${pacienteId}';
       delete from "BorradorEvolucion" where "pacienteId"='${pacienteId}';
       delete from "Orden" where "pacienteId"='${pacienteId}';
       delete from "PacienteTenant" where id='${pacienteId}';
       delete from "Persona" where id='${personaId}';
       ${teniaFact ? `update "ConfigFacturacion" set "codigoPrestador"=${prestadorOriginal ? `'${prestadorOriginal}'` : "null"} where "organizationId"='${org}';` : `delete from "ConfigFacturacion" where "organizationId"='${org}';`}
       update "ConfigCentro" set "tipoCentro"='${tipoOriginal}' where "organizationId"='${org}';`);
});

test.describe("especialista", () => {
  test.use({ storageState: SESION_ESP });

  test("exporta una evolución firmada, el JSON es un Bundle FHIR válido y queda auditado", async ({ page }) => {
    await page.goto(urlOrden());
    const antesEv = eventos("rda.exportada"), antesAcc = eventos("acceso.rda");
    const botones = page.getByRole("button", { name: "Exportar RDA (FHIR)" });
    await expect(botones).toHaveCount(2);
    const [descarga] = await Promise.all([page.waitForEvent("download"), botones.nth(1).click()]); // lista descendente: folio 1 al final
    const ruta = await descarga.path();
    const texto = fs.readFileSync(ruta, "utf8");
    const bundle = JSON.parse(texto);
    expect(validarRda(bundle)).toEqual({ ok: true });
    expect(bundle.type).toBe("document");
    expect(bundle.entry[0].resource.resourceType).toBe("Composition");
    expect(texto).not.toMatch(/secret|credencial|BETTER_AUTH/i);
    expect(texto).not.toContain("<script>");
    await expect.poll(() => eventos("rda.exportada")).toBe(antesEv + 1);
    expect(eventos("acceso.rda")).toBe(antesAcc + 1);
    const detalle = sql(`select string_agg(detalle::text,' ') from "Evento" where "pacienteId"='${pacienteId}' and tipo in ('rda.exportada','acceso.rda')`);
    expect(detalle).not.toContain("K021");
    expect(detalle).not.toContain("Hallazgo ficticio");
    const r = await page.request.get(`/api/rda/${evA}`);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("application/fhir+json");
    expect(r.headers()["cache-control"]).toContain("no-store");
  });

  test("la evolución sin diagnóstico no se exporta y dice qué falta", async ({ page }) => {
    await page.goto(urlOrden());
    await page.getByRole("button", { name: "Exportar RDA (FHIR)" }).first().click();
    await expect(page.getByText(/diagnóstico CIE-10/).first()).toBeVisible();
    const r = await page.request.get(`/api/rda/${evB}`);
    expect(r.status()).toBe(422);
    expect((await r.json()).faltan.join()).toContain("diagnóstico CIE-10");
  });

  test("un borrador no se exporta", async ({ page }) => {
    const r = await page.request.get(`/api/rda/${borrador}`);
    expect(r.status()).toBe(422);
    expect((await r.json()).faltan.join()).toContain("firma");
  });

  test("sin código de prestador no se exporta", async ({ page }) => {
    sql(`update "ConfigFacturacion" set "codigoPrestador"=null where "organizationId"='${org}'`);
    try {
      const r = await page.request.get(`/api/rda/${evA}`);
      expect(r.status()).toBe(422);
      expect((await r.json()).faltan.join()).toContain("código del prestador");
    } finally {
      sql(`update "ConfigFacturacion" set "codigoPrestador"='110010000101' where "organizationId"='${org}'`);
    }
  });

  test("un id inexistente da 404", async ({ page }) => {
    expect((await page.request.get("/api/rda/no-existe")).status()).toBe(404);
  });

  test("en un centro radiológico la ruta da 404", async ({ page }) => {
    sql(`update "ConfigCentro" set "tipoCentro"='${tipoOriginal}' where "organizationId"='${org}'`);
    try {
      expect((await page.request.get(`/api/rda/${evA}`)).status()).toBe(404);
    } finally {
      sql(`update "ConfigCentro" set "tipoCentro"='CENTRO_ODONTOLOGICO' where "organizationId"='${org}'`);
    }
  });

  test("390 px y oscuro: sin desborde, el botón recibe foco visible y axe no ve violaciones serias", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: SESION_ESP, viewport: { width: 390, height: 844 }, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" }); // axe no debe medir a media animación
    await page.goto(urlOrden());
    const boton = page.getByRole("button", { name: "Exportar RDA (FHIR)" }).first();
    await expect(boton).toBeVisible();
    expect(await sinDesborde(page)).toBe(true);
    for (let i = 0; i < 80 && !(await boton.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(boton).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/diagnóstico CIE-10/).first()).toBeVisible();
    await expect(boton).toBeFocused();
    await page.waitForTimeout(200); // el anillo de foco entra con una transición de 100 ms
    await page.screenshot({ path: `${SCRATCH}/foco-390-oscuro.png` });
    const serias = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serias.map((v) => v.id)).toEqual([]);
    await ctx.close();
  });
});

test.describe("otros roles y centros", () => {
  test("recepción no ve el botón y la ruta da 404", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: SESION_REC });
    const page = await ctx.newPage();
    expect((await page.request.get(`/api/rda/${evA}`)).status()).toBe(404);
    await page.goto(`/pacientes/${pacienteId}`);
    await expect(page.getByRole("button", { name: "Exportar RDA (FHIR)" })).toHaveCount(0);
    await ctx.close();
  });
  test("remitente y admin de otro centro reciben 404", async ({ browser }) => {
    for (const estado of [SESION_DOC, authFile("admin2"), SESION_ODONTO]) {
      const ctx = await browser.newContext({ storageState: estado });
      expect((await ctx.request.get(`/api/rda/${evA}`)).status(), estado).toBe(404);
      await ctx.close();
    }
  });
});

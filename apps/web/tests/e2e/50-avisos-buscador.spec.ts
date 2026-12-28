import { expect, test } from "@playwright/test";
import { authFile } from "./helpers";
import { sesionQa, sql } from "./qa-usuarios";

// Campana, contadores del menú y buscador de la barra. Datos propios con sufijo, borrados al final.
test.describe.configure({ mode: "serial" });

const S = String(Date.now()).slice(-8);
const PROPIO = `QA50 Llego ${S}`, AJENO = `QA50 Ajeno ${S}`, NOTA = `QA50-M5-NOTA-${S}`;
const org = (slug: string) => `(SELECT id FROM "Organization" WHERE slug='${slug}')`;

test.beforeAll(async ({ browser, baseURL }) => {
  await sesionQa(browser, "especialistaOdonto", baseURL!); // crea el otro centro si falta
  // Va de primera en el día (00:01 en Bogotá) para entrar siempre entre los avisos que caben.
  const inicio = `((now() AT TIME ZONE 'America/Bogota')::date + time '00:01') AT TIME ZONE 'America/Bogota'`;
  for (const [k, slug, nombre] of [["p", "radex-demo", PROPIO], ["a", "qa-odonto", AJENO]]) {
    sql(`INSERT INTO "Sala"(id,"organizationId",nombre) VALUES ('s50${k}${S}',${org(slug)},'QA50 ${k}');
      INSERT INTO "Persona"(id,"tipoDocumento","numeroDocumento",nombre) VALUES ('pe50${k}${S}','CC','50${S}${k}','${nombre}');
      INSERT INTO "PacienteTenant"(id,"organizationId","personaId",nombre) VALUES ('pa50${k}${S}',${org(slug)},'pe50${k}${S}','${nombre}');
      INSERT INTO "Cita"(id,"organizationId","salaId","pacienteId",inicio,fin,estado,notas) VALUES ('c50${k}${S}',${org(slug)},'s50${k}${S}','pa50${k}${S}',${inicio},${inicio}+interval '30 min','LLEGO','${NOTA}');`);
  }
});
test.afterAll(() => {
  for (const k of ["p", "a"]) sql(`DELETE FROM "Cita" WHERE id='c50${k}${S}'; DELETE FROM "Sala" WHERE id='s50${k}${S}'; DELETE FROM "PacienteTenant" WHERE id='pa50${k}${S}'; DELETE FROM "Persona" WHERE id='pe50${k}${S}';`);
});

test("cada rol recibe solo los avisos de su centro y sin notas clínicas", async ({ browser, baseURL }) => {
  const pedir = async (storageState: string) => {
    const c = await browser.newContext({ storageState, baseURL });
    const texto = await (await c.request.get("/api/avisos")).text();
    await c.close();
    return texto;
  };
  const recepcion = await pedir(await sesionQa(browser, "recepcion", baseURL!));
  expect(recepcion).toContain(`Qa50 Llego ${S}`);
  expect(recepcion).not.toContain(AJENO.slice(4));
  expect(recepcion).not.toContain(NOTA);
  const odonto = await pedir(await sesionQa(browser, "especialistaOdonto", baseURL!));
  expect(odonto).toContain(`Qa50 Ajeno ${S}`);
  expect(odonto).not.toContain(PROPIO.slice(4));
  // Remitente y laboratorio no abren agenda ni CRM: nada que avisar.
  for (const estado of [authFile("doctor"), await sesionQa(browser, "recepcionLab", baseURL!)]) expect(JSON.parse(await pedir(estado)).avisos).toEqual([]);
});

test("la campana muestra quién llegó, lleva a la agenda y deja de marcarlo como nuevo", async ({ browser, baseURL }) => {
  const c = await browser.newContext({ storageState: await sesionQa(browser, "recepcion", baseURL!), baseURL });
  const page = await c.newPage();
  await page.goto("/inicio");
  await page.getByRole("button", { name: /^Avisos, \d+ sin ver$/ }).click();
  await page.getByRole("link", { name: new RegExp(`Qa50 Llego ${S} llegó`) }).click();
  await expect(page).toHaveURL(/\/agenda\?fecha=/);
  await expect(page.getByRole("button", { name: "Avisos", exact: true })).toBeVisible();
  await c.close();
});

test("el buscador es solo un icono, se abre con foco en el campo y devuelve el foco al cerrar", async ({ browser, baseURL }) => {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const c = await browser.newContext({ storageState: authFile("admin"), baseURL, viewport });
    const page = await c.newPage();
    await page.goto("/inicio");
    const lupa = page.getByRole("button", { name: "Buscar pacientes y órdenes" });
    const caja = (await lupa.boundingBox())!;
    expect(Math.abs(caja.width - caja.height)).toBeLessThan(2);
    expect(caja.width).toBeGreaterThanOrEqual(44);
    await lupa.click();
    await expect(page.getByRole("dialog").getByRole("combobox")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(lupa).toBeFocused();
    await c.close();
  }
});

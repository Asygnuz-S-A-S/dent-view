import { expect, test, type Page } from "@playwright/test";
import { authFile } from "./helpers";
import { sesionQa, sql } from "./qa-usuarios";

// CRM en radiología: la etapa del lead sigue a sus citas. Datos propios con sufijo en radex-demo (con sala propia), borrados al final.
test.describe.configure({ mode: "serial" });
test.use({ storageState: authFile("admin") });

const S = String(Date.now()).slice(-8);
const PACIENTE = `QA49 Lead ${S}`;
const DOCTOR = `QA49 Doctor ${S}`;
const SALA = `QA49 Sala ${S}`;
const INTERES = `QA49-AJENO-${S}`;
const ORG = `(SELECT id FROM "Organization" WHERE slug='radex-demo')`;

test.beforeAll(() => { sql(`INSERT INTO "Sala"(id,"organizationId",nombre) VALUES ('s49${S}',${ORG},'${SALA}');`); });
test.afterAll(() => {
  sql(`DELETE FROM "Cita" WHERE "salaId"='s49${S}'; DELETE FROM "Sala" WHERE id='s49${S}';
    DELETE FROM "Lead" WHERE nombre IN ('${PACIENTE}','${DOCTOR}');
    DELETE FROM "PacienteTenant" WHERE nombre='${PACIENTE}'; DELETE FROM "Persona" WHERE "numeroDocumento"='49${S}';`);
});

async function crearLead(page: Page, nombre: string, tipo: "Paciente" | "Doctor", interes = "") {
  await page.goto("/crm/leads");
  await page.getByRole("button", { name: "Nuevo lead" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("¿Quién es?").selectOption({ label: tipo });
  await d.getByLabel("Nombre", { exact: true }).fill(nombre);
  await d.getByLabel("Teléfono", { exact: true }).fill("3001234567");
  if (interes) await d.getByLabel("Interés", { exact: true }).fill(interes);
  await d.getByRole("button", { name: "Crear lead" }).click();
  await expect(page.getByText("Lead creado")).toBeVisible();
}

const abrirFicha = async (page: Page, nombre: string) => {
  await page.goto(`/crm/leads?vista=lista&q=${encodeURIComponent(nombre)}`);
  await page.getByRole("link", { name: nombre }).click();
  await expect(page.getByRole("heading", { level: 1, name: nombre })).toBeVisible();
};

const enDias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** Guarda en la sala propia, en otro día (así el lead queda enlazado a cualquier hora), y la deja en el pasado para «¿Asistieron?». */
async function guardarYVencer(page: Page, horas: number) {
  const dlg = page.getByRole("dialog", { name: "Nueva cita" });
  await dlg.getByRole("combobox", { name: "Sala" }).click();
  await page.getByRole("option", { name: SALA }).click();
  await dlg.getByLabel("Fecha de la cita").fill(enDias(3));
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Cita creada")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`fecha=${enDias(3)}`));
  sql(`UPDATE "Cita" SET inicio=now()-interval '${horas} hours', fin=now()-interval '${horas} hours'+interval '30 min' WHERE "salaId"='s49${S}' AND estado='PROGRAMADA';`);
}

test("lead → agendar → No → contactado con tarea → reagendar → Sí → ganado", async ({ page }) => {
  await crearLead(page, PACIENTE, "Paciente");
  await abrirFicha(page, PACIENTE);
  await page.getByRole("button", { name: "Agendar cita" }).click();
  await page.getByRole("dialog").getByLabel("Número de documento").fill(`49${S}`);
  await page.getByRole("button", { name: "Seguir a la agenda" }).click();
  await guardarYVencer(page, 3);
  await abrirFicha(page, PACIENTE);
  await expect(page.getByText("Cita agendada").first()).toBeVisible();

  const pregunta = page.getByRole("group", { name: `¿Asistió ${PACIENTE}?` });
  await page.goto("/crm/tareas");
  await pregunta.getByRole("button", { name: "No", exact: true }).click();
  await expect(pregunta).toHaveCount(0);
  await abrirFicha(page, PACIENTE);
  await expect(page.getByText("Contactado").first()).toBeVisible();
  await expect(page.getByText("Reagendar cita")).toBeVisible();

  await page.getByRole("link", { name: "Agendar cita" }).click();
  await guardarYVencer(page, 2);
  await page.goto("/crm/tareas");
  await pregunta.getByRole("button", { name: "Sí" }).click();
  await expect(pregunta).toHaveCount(0);
  await abrirFicha(page, PACIENTE);
  await expect(page.getByText("Ganado").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Marcar perdido" })).toHaveCount(0);
});

test("mover desde el diálogo una cita perdida a otro día la vuelve a programar", async ({ page }) => {
  const nombre = PACIENTE.toLowerCase();
  sql(`UPDATE "Cita" SET estado='NO_ASISTIO', inicio=date_trunc('day',now())+interval '6 days 14 hours', fin=date_trunc('day',now())+interval '6 days 14 hours 30 minutes'
    WHERE id=(SELECT id FROM "Cita" WHERE "salaId"='s49${S}' ORDER BY inicio LIMIT 1);`);
  const dia = sql(`SELECT (inicio AT TIME ZONE 'America/Bogota')::date FROM "Cita" WHERE "salaId"='s49${S}' AND estado='NO_ASISTIO';`);
  await page.goto(`/agenda?fecha=${dia}`);
  await page.getByRole("button", { name: new RegExp(`${nombre}[, ]+09:00`, "i") }).click();
  await page.getByRole("button", { name: "Mover o editar" }).click();
  const dlg = page.getByRole("dialog", { name: "Editar cita" });
  await dlg.getByLabel("Fecha de la cita").fill(enDias(8));
  await expect(dlg.getByText("la cita vuelve a «Programada»")).toBeVisible();
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Cita actualizada")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`fecha=${enDias(8)}`));
  await expect(page.getByRole("button", { name: new RegExp(`${nombre}[, ]+09:00 · Programada`, "i") })).toBeVisible();
});

test("lead doctor: sin «Agendar cita» y filtrable", async ({ page }) => {
  await crearLead(page, DOCTOR, "Doctor", INTERES);
  await abrirFicha(page, DOCTOR);
  await expect(page.getByRole("button", { name: "Agendar cita" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Agendar cita" })).toHaveCount(0);
  await page.goto(`/crm/leads?vista=lista&tipo=DOCTOR&q=${S}`);
  await expect(page.getByRole("link", { name: DOCTOR })).toBeVisible();
  await expect(page.getByRole("link", { name: PACIENTE })).toHaveCount(0);
});

test("404 para remitente y laboratorio; el especialista no ve intereses ajenos", async ({ browser, baseURL }) => {
  const sesiones = { doctor: authFile("doctor"), lab: await sesionQa(browser, "recepcionLab", baseURL!) };
  for (const estado of Object.values(sesiones)) {
    const c = await browser.newContext({ storageState: estado, baseURL });
    const page = await c.newPage();
    for (const r of ["/crm", "/crm/leads", "/crm/tareas"]) expect((await page.goto(r))?.status(), r).toBe(404);
    await c.close();
  }
  const c = await browser.newContext({ storageState: await sesionQa(browser, "especialista", baseURL!), baseURL });
  expect(await (await c.request.get("/crm/leads")).text()).not.toContain(INTERES);
  await c.close();
});

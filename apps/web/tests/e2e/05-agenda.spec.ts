import { expect, test, type Page } from "@playwright/test";
import { authFile, guardarEstado, leerEstado } from "./helpers";
import { sesionQa, sql } from "./qa-usuarios";

test.use({ storageState: authFile("admin") });
test.describe.configure({ mode: "serial" });

// Fecha futura distinta por ejecución para no chocar con citas de corridas anteriores.
function fechaPrueba() {
  const d = new Date(Date.now() + (40 + (Date.now() % 300)) * 86_400_000);
  return d.toISOString().slice(0, 10);
}

async function elegirPaciente(page: Page, doc: string) {
  const dlg = page.getByRole("dialog", { name: "Nueva cita" });
  await dlg.getByRole("combobox", { name: "Paciente" }).click();
  await page.getByPlaceholder("Nombre o documento").fill(doc);
  await page.getByRole("option").filter({ hasText: doc }).click();
  return dlg;
}

test("crear cita en una franja y verla en la agenda", async ({ page }) => {
  const fecha = fechaPrueba();
  guardarEstado({ citaHora: fecha });
  await page.goto(`/agenda?fecha=${fecha}`);
  await page.getByRole("button", { name: "Agendar en CS 9600 · Tomografía a las 09:00" }).click();
  const dlg = await elegirPaciente(page, leerEstado().doc!);
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Cita creada")).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(`${leerEstado().nombre!.toLowerCase()}[, ]+09:00`) })).toBeVisible();
});

test("cita cruzada en la misma sala y franja es rechazada", async ({ page }) => {
  const fecha = leerEstado().citaHora!;
  await page.goto(`/agenda?fecha=${fecha}`);
  // La franja 09:15 está tapada por la cita; se abre 09:30 (libre) y se mueve el inicio a 09:15 desde el diálogo.
  await page.getByRole("button", { name: "Agendar en CS 9600 · Tomografía a las 09:30" }).click();
  // Otro paciente (Ana Torres, seed) para aislar el conflicto de sala.
  const dlg = await elegirPaciente(page, "900003");
  await dlg.getByRole("combobox").filter({ hasText: "09:30" }).click();
  await page.getByRole("option", { name: "09:15" }).click();
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Cita creada")).toHaveCount(0);
  await expect(page.getByText("Ya hay una cita en esa sala a esa hora")).toBeVisible();
  await expect(dlg).toBeVisible();
  await dlg.getByRole("button", { name: "Cancelar" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: /ana torres, 09:15/ })).toHaveCount(0);
});

test("/agenda?paciente=<id> abre «Nueva cita» con ese paciente (botón «Agendar cita» de una valoración)", async ({ page }) => {
  const { pacienteId, nombre } = leerEstado();
  await page.goto(`/agenda?paciente=${pacienteId}`);
  const dlg = page.getByRole("dialog", { name: "Nueva cita" });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByRole("combobox", { name: "Paciente" })).toContainText(new RegExp(nombre!, "i"));
  // En un día sin citas propone la primera franja libre (07:00), no las 09:00 fijas.
  await page.goto(`/agenda?fecha=2099-01-05&paciente=${pacienteId}`);
  await expect(dlg.getByRole("combobox", { name: "Inicio" })).toHaveText("07:00");
  // Un id ajeno o inexistente no abre nada.
  await page.goto("/agenda?paciente=no-existe");
  await expect(page.getByRole("dialog", { name: "Nueva cita" })).toHaveCount(0);
});

test.describe("móvil 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("el segmento «Sala» cambia de sala con flechas", async ({ browser, baseURL }) => {
    // Centro QA con 2 salas: radex-demo tiene más de 3 y muestra un select en vez del segmento.
    const estado = await sesionQa(browser, "especialistaOdonto", baseURL!);
    sql(`insert into "Sala"(id,"organizationId",nombre) select 'qa-sala2-qa-odonto', id, 'Sala QA 2' from "Organization" where slug='qa-odonto' on conflict (id) do nothing;`);
    const ctx = await browser.newContext({ storageState: estado, baseURL: baseURL!, viewport: { width: 390, height: 844 } });
    try {
      const page = await ctx.newPage();
      await page.goto("/agenda");
      const salas = page.getByRole("radiogroup", { name: "Sala" }).getByRole("radio");
      await expect(salas).toHaveCount(2);
      await salas.nth(0).focus();
      await page.keyboard.press("ArrowRight");
      await expect(salas.nth(1)).toBeFocused();
      await page.keyboard.press("Space");
      await expect(salas.nth(1)).toBeChecked();
    } finally { await ctx.close(); }
  });
});

import { expect, test, type Page } from "@playwright/test";
import { authFile, leerEstado } from "./helpers";
import { sql } from "./qa-usuarios";

test.use({ storageState: authFile("admin") });

const sinScrollHorizontal = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

// Pantallas del lote L6: además de la página, `main` no desborda y las filas son legibles.
const ALCANCE = new Set(["Pacientes", "Órdenes", "Informes", "Estudios", "Agenda", "Ficha del paciente"]);

const rutas: [string, () => string][] = [
  ["Inicio", () => "/inicio"],
  ["Pacientes", () => "/pacientes"],
  ["Órdenes", () => "/ordenes"],
  ["Convenios", () => "/convenios"],
  ["Perfil", () => "/perfil"],
  ["Agenda", () => "/agenda"],
  ["Estudios", () => "/estudios"],
  ["Informes", () => "/informes"],
  ["Nueva orden", () => "/ordenes/nueva"],
  ["Ficha del paciente", () => `/pacientes/${leerEstado().pacienteId}`],
];

for (const [nombre, ruta] of rutas) {
  test(`${nombre}: sin scroll horizontal en móvil`, async ({ page }) => {
    await page.goto(ruta());
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(await sinScrollHorizontal(page)).toBe(true);
    if (!ALCANCE.has(nombre)) return;
    expect(await page.locator("main").evaluate((m) => m.scrollWidth <= m.clientWidth)).toBe(true);
    expect(await page.locator("[data-slot=table-container]").evaluateAll((ts) => ts.every((t) => t.scrollWidth <= t.clientWidth))).toBe(true);
    // Filas legibles: alto táctil y dentro del viewport (lista tipo inset a 390 px).
    const fila = page.locator("tbody tr").first();
    if (await fila.count()) {
      const caja = (await fila.boundingBox())!;
      expect(caja.height).toBeGreaterThanOrEqual(44);
      expect(caja.x + caja.width).toBeLessThanOrEqual(390 + 1);
    }
  });
}

test("el menú lateral se abre con el botón en móvil", async ({ page }) => {
  await page.goto("/inicio");
  await expect(page.getByRole("link", { name: "Pacientes" })).toBeHidden();
  await page.getByRole("button", { name: "Toggle Sidebar" }).first().click();
  await expect(page.getByRole("link", { name: "Pacientes" })).toBeVisible();
  await page.getByRole("link", { name: "Pacientes" }).click();
  await expect(page).toHaveURL(/\/pacientes$/);
});

// table-fixed oculta el desborde del contenedor: se exige además que ninguna celda visible desborde.
const sinDesbordeDeCeldas = (page: Page) =>
  page.locator("[data-slot=table-container] td").evaluateAll((tds) =>
    tds.filter((td) => (td as HTMLElement).offsetParent !== null && td.scrollWidth > td.clientWidth + 1).map((td) => (td.textContent ?? "").slice(0, 40)));

// Tablas dentro de pestañas: ninguna desborda su contenedor ni el documento.
const sinDesbordeDeTablas = async (page: Page) => {
  expect(await page.locator("[role=tabpanel] [data-slot=table-container]").evaluateAll((ts) => ts.every((t) => t.scrollWidth <= t.clientWidth))).toBe(true);
  expect(await sinDesbordeDeCeldas(page)).toEqual([]);
  expect(await sinScrollHorizontal(page)).toBe(true);
};
const recorrerPestanas = async (page: Page) => {
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  const tabs = page.getByRole("tab");
  const n = await tabs.count();
  for (let i = 0; i < n; i++) {
    await tabs.nth(i).click();
    await sinDesbordeDeTablas(page);
  }
};

test("Ficha del paciente: ninguna pestaña desborda (con seguimiento sembrado)", async ({ page }) => {
  const pid = leerEstado().pacienteId!;
  const segId = `qa-resp-seg-${Date.now()}`;
  sql(`insert into "Seguimiento"(id,"organizationId","pacienteId",motivo,"mesObjetivo",nota) select '${segId}',"organizationId",id,'CONTROL',current_date,'Nota larga de prueba para verificar que el texto parte en varias líneas a 390 px sin desbordar' from "PacienteTenant" where id='${pid}'`);
  try {
    await page.goto(`/pacientes/${pid}`);
    await recorrerPestanas(page);
  } finally {
    sql(`delete from "Seguimiento" where id='${segId}'`);
  }
});

test("Informe emitido: la entrega de resultados no desborda en móvil (con enlace de nombre y correo largos)", async ({ page }) => {
  const iid = leerEstado().informeId!;
  const encId = `qa-resp-enl-${Date.now()}`;
  const correo = `${"destinatario.con.correo.muy.largo".padEnd(40, "x")}@${"dominio-de-prueba".padEnd(26, "y")}.com`;
  sql(`insert into "EnlaceEntrega"(id,"organizationId","pacienteId","informeId","destinatarioTipo","destinatarioNombre","destinatarioCorreo","tokenHash","codigoHash","venceEn") select '${encId}',"organizationId","pacienteId",id,'PACIENTE','Maria Fernanda Rodriguez Castellanos','${correo}','qa-th-${encId}','qa-ch-${encId}',now()+interval '10 days' from "Informe" where id='${iid}'`);
  try {
    await page.goto(`/informes/${iid}`);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page.getByText(correo)).toBeVisible();
    expect(await sinDesbordeDeCeldas(page)).toEqual([]);
    expect(await page.locator("[data-slot=table-container]").evaluateAll((ts) => ts.every((t) => t.scrollWidth <= t.clientWidth))).toBe(true);
    expect(await sinScrollHorizontal(page)).toBe(true);
  } finally {
    sql(`delete from "EnlaceEntrega" where id='${encId}'`);
  }
});

test("Orden: ninguna pestaña desborda (Servicios y precio incluida)", async ({ page }) => {
  await page.goto(`/ordenes/${leerEstado().ordenId}`);
  await recorrerPestanas(page);
});

test.describe("superadmin", () => {
  test.use({ storageState: authFile("superadmin") });
  test("Plataforma: la tabla de centros no desborda en móvil", async ({ page }) => {
    await page.goto("/plataforma");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(await sinScrollHorizontal(page)).toBe(true);
    expect(await page.locator("[data-slot=table-container]").evaluateAll((ts) => ts.every((t) => t.scrollWidth <= t.clientWidth))).toBe(true);
  });
});

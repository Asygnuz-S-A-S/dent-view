import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { abrirPestana, authFile, leerEstado } from "./helpers";
import { enlaceResultadosValido, sesionQa, sql } from "./qa-usuarios";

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
  // La ficha guarda parte de sus secciones en «Más secciones».
  const mas = page.getByRole("button", { name: "Más secciones" });
  if (!(await mas.count())) return;
  await mas.click();
  const resto = await page.getByRole("menuitem").allInnerTexts();
  await page.keyboard.press("Escape");
  for (const nombre of resto) {
    await abrirPestana(page, nombre);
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

// L6: visitante sin sesión en las páginas públicas a 390 px; las de token llevan el pie de marca.
test.describe("visitante", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  const publicas: [string, boolean][] = [
    ["/ingresar", false],
    ["/recuperar", false],
    ["/resultados/token-invalido", true],
    ["/valoracion/token-invalido", true],
    ["/presupuesto/token-invalido", true],
    ["/baja/token-invalido", true],
    ["/verificar/codigo-invalido", true],
  ];
  // Landing comercial (L3 a L5): debe responder 200 sin redirigir.
  for (const ruta of ["/", "/demo", "/privacidad"]) {
    test(`${ruta}: sin scroll horizontal y axe limpio`, async ({ page }) => {
      const r = await page.request.get(ruta, { maxRedirects: 0 });
      expect(r.status()).toBe(200);
      await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      expect(await sinScrollHorizontal(page)).toBe(true);
      const graves = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
      expect(graves).toEqual([]);
    });
  }
  for (const [ruta, conPie] of publicas) {
    test(`${ruta}: sin scroll horizontal${conPie ? " y con pie de marca" : ""}`, async ({ page }) => {
      await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      expect(await sinScrollHorizontal(page)).toBe(true);
      if (conPie) await expect(page.getByText("Con tecnología de Mesial Hub")).toBeVisible();
    });
  }
  test("axe: páginas públicas sin violaciones serias ni críticas", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); // sin transición de color que axe mida a medias
    for (const [ruta] of publicas) {
      await page.goto(ruta);
      const r = await new AxeBuilder({ page }).analyze();
      const graves = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${ruta}: ${v.id}`);
      expect(graves).toEqual([]);
    }
  });
});

const graves = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);

// L6: axe sobre /inicio de cada perfil, a 390 px y en claro/oscuro.
test.describe("axe en /inicio por perfil", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("admin, recepción, radiólogo, doctor y superadmin", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    const perfiles: [string, string][] = [
      ["admin", authFile("admin")], ["recepción", await sesionQa(browser, "recepcion", baseURL!)], ["radiólogo", await sesionQa(browser, "especialista", baseURL!)],
      ["doctor", authFile("doctor")], ["superadmin", authFile("superadmin")],
    ];
    for (const [nombre, estado] of perfiles) {
      for (const esquema of ["light", "dark"] as const) {
        const ctx = await browser.newContext({ storageState: estado, baseURL, viewport: { width: 390, height: 844 }, colorScheme: esquema, reducedMotion: "reduce" }); // axe no debe medir a media animación de entrada
        const page = await ctx.newPage();
        await page.goto("/inicio");
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        expect(await graves(page), `${nombre} ${esquema}`).toEqual([]);
        await ctx.close();
      }
    }
  });
});

test.describe("página pública con token válido", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("resultados con token válido: axe limpio, sin scroll y con pie de marca", async ({ page }) => {
    const { ruta, limpiar } = enlaceResultadosValido(leerEstado().informeId!);
    try {
      for (const esquema of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: esquema });
        await page.goto(ruta);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await expect(page.getByText("Con tecnología de Mesial Hub")).toBeVisible();
        expect(await sinScrollHorizontal(page)).toBe(true);
        expect(await graves(page), esquema).toEqual([]);
      }
    } finally {
      limpiar();
    }
  });
});

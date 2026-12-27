import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { authFile } from "./helpers";
import { sesionQa, sql } from "./qa-usuarios";

// Convenios por volumen (beneficio comercial al cliente que compra; no es comisión por remitir pacientes): se configura el beneficio de un convenio,
// se factura una orden al pagador y se paga, se ve el movimiento, se cierra la liquidación, el saldo se aplica a otra cuenta, al anular el pago
// se reversa con un asiento contrario, filtros y CSV cuadran, otro centro no ve nada y recepción/remitente no acceden a la configuración.
// Datos propios "QA Beneficio <sufijo>" en radex-demo que se borran al final.
test.describe.configure({ mode: "serial", timeout: 120_000 });
test.use({ storageState: authFile("admin") });

const SUF = String(Date.now()).slice(-7);
const NOMBRE = `QA Beneficio ${SUF}`;
const DOC = `QABN${SUF}`;
const CONVENIO = `QA Consultorio ${SUF}`;
const id = (p: string) => `qabn${p}${SUF}`;
let org = "";
let rec: BrowserContext;
let facturaUno = "";
let facturaDos = "";

const ordenSql = (n: string, numero: number) => `
  insert into "Orden"(id,"organizationId",numero,"pacienteId",estado,"convenioId","actualizadoEn")
    values ('${id(`o${n}`)}','${org}',(select coalesce(max(numero),0)+${numero} from "Orden" where "organizationId"='${org}'),'${id("pac")}','TOMADA','${id("conv")}',now());
  insert into "OrdenItem"(id,"ordenId","servicioId",nombre,precio) values ('${id(`oi${n}`)}','${id(`o${n}`)}','${id("srv")}','QA Estudio ${SUF}',100000);`;

test.beforeAll(async ({ browser, baseURL }) => {
  org = sql(`select id from "Organization" where slug='radex-demo'`);
  sql(`insert into "Persona"(id,"tipoDocumento","numeroDocumento",nombre) values ('${id("per")}','CC','${DOC}','${NOMBRE}');
       insert into "PacienteTenant"(id,"organizationId","personaId",nombre) values ('${id("pac")}','${org}','${id("per")}','${NOMBRE}');
       insert into "Servicio"(id,"organizationId",categoria,nombre,"precioDigital","precioImpreso",descuento) values ('${id("srv")}','${org}','OTRO','QA Estudio ${SUF}',100000,100000,0);
       insert into "Convenio"(id,"organizationId",nombre,"tipoPagador") values ('${id("conv")}','${org}','${CONVENIO}','EMPRESA');
       ${ordenSql("1", 1)}
       ${ordenSql("2", 2)}`);
  rec = await browser.newContext({ storageState: await sesionQa(browser, "recepcion", baseURL!), baseURL: baseURL! });
});

test.afterAll(async () => {
  await rec?.close();
  try {
    sql(`delete from "MovimientoBeneficio" where "convenioId"='${id("conv")}';
         delete from "AplicacionBeneficio" where "convenioId"='${id("conv")}';
         delete from "LiquidacionBeneficio" where "convenioId"='${id("conv")}';
         delete from "Factura" where "pacienteId"='${id("pac")}';
         delete from "Evento" where "pacienteId"='${id("pac")}' or detalle->>'convenioId'='${id("conv")}';
         delete from "OrdenItem" where "ordenId" in (select id from "Orden" where "pacienteId"='${id("pac")}');
         delete from "Orden" where "pacienteId"='${id("pac")}';
         delete from "Convenio" where id='${id("conv")}';
         delete from "Servicio" where id='${id("srv")}';
         delete from "PacienteTenant" where id='${id("pac")}';
         delete from "Persona" where "numeroDocumento"='${DOC}';`);
  } catch { /* sin docker: borrar a mano los registros "QA Beneficio" */ }
});

async function facturarOrden(page: Page, orden: string): Promise<string> {
  await page.goto(`/facturacion/nueva?orden=${id(orden)}`);
  await page.getByRole("combobox", { name: "Responsable" }).click();
  await page.getByRole("option", { name: "Convenio", exact: true }).click();
  await page.getByLabel("Convenio", { exact: true }).fill(CONVENIO);
  await page.getByRole("button", { name: "Crear cuenta de cobro" }).click();
  await expect(page).toHaveURL(/\/facturacion\/(?!nueva)[^/]+$/);
  return page.url().split("/").pop()!;
}

test("el admin configura el beneficio por volumen del convenio y ve el aviso legal", async ({ page }) => {
  await page.goto(`/convenios/${id("conv")}`);
  await expect(page.getByText("Este beneficio es un descuento comercial al cliente que compra los servicios. No es un pago por remitir pacientes. Valida el texto del convenio con tu asesor legal.")).toBeVisible();
  await page.getByLabel(/^Valor base/).fill("10");
  await page.getByRole("button", { name: "Agregar tramo" }).click();
  await page.getByLabel("Desde el estudio").fill("5");
  await page.getByLabel(/^Valor \(%\)$/).fill("20");
  await page.getByRole("button", { name: "Guardar beneficio" }).click();
  await expect(page.getByText("Beneficio por volumen guardado")).toBeVisible();
  expect(sql(`select version||'/'||tipo||'/'||entrega||'/'||valor from "ConvenioBeneficio" where "convenioId"='${id("conv")}'`)).toBe("1/PORCENTAJE/SALDO_A_FAVOR/10.00");
  // Un valor inválido se rechaza en el servidor y no sube la versión.
  await page.getByLabel(/^Valor base/).fill("150");
  await page.getByRole("button", { name: "Guardar beneficio" }).click();
  await expect(page.getByText(/valor base no es válido/i)).toBeVisible();
  expect(sql(`select version from "ConvenioBeneficio" where "convenioId"='${id("conv")}'`)).toBe("1");
  await page.getByLabel(/^Valor base/).fill("10");
});

test("factura al pagador, pago y movimiento de beneficio generado (con badge en orden y cuenta)", async ({ page }) => {
  await page.goto(`/ordenes/${id("o1")}`);
  await expect(page.getByText("Convenio con beneficio por volumen")).toBeVisible();
  facturaUno = await facturarOrden(page, "o1");
  await expect(page.getByText("Convenio con beneficio por volumen")).toBeVisible();
  await page.getByRole("button", { name: "Registrar abono" }).click();
  await page.getByRole("dialog", { name: "Registrar abono" }).getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByText("Abono registrado")).toBeVisible();
  await page.goto(`/convenios/beneficios?cliente=${id("conv")}`);
  const fila = page.getByTestId("fila-movimiento");
  await expect(fila).toHaveCount(1);
  await expect(fila).toContainText(NOMBRE.toLowerCase());
  await expect(fila).toContainText("$ 10.000");
  await expect(fila).toContainText("Generado");
  await expect(page.getByTestId("totales-movimientos")).toContainText("beneficio $ 10.000");
  expect(sql(`select count(*) from "MovimientoBeneficio" where "convenioId"='${id("conv")}'`)).toBe("1");
});

test("cerrar la liquidación deja el saldo disponible y se aplica a otra cuenta sin pasarse", async ({ page }) => {
  await page.goto(`/convenios/beneficios/${id("conv")}`);
  await page.getByRole("button", { name: /^Cerrar mes/ }).click();
  await expect(page.getByText(/Liquidación .* cerrada/)).toBeVisible();
  await expect(page.getByTestId("liquidacion")).toContainText("Cerrada");
  await expect(page.getByTestId("liquidacion")).toContainText("total $ 10.000");
  await page.getByLabel(/^Notas de la liquidación/).fill("Revisado con el consultorio");
  await page.getByRole("button", { name: /^Guardar seguimiento/ }).click();
  await expect(page.getByText("Seguimiento guardado")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/^Notas de la liquidación/)).toHaveValue("Revisado con el consultorio");
  await expect(page.getByText("Saldo disponible", { exact: true }).locator("xpath=../..")).toContainText("$ 10.000");

  facturaDos = await facturarOrden(page, "o2");
  await page.getByRole("button", { name: "Aplicar saldo de convenio" }).click();
  await expect(page.getByText("Saldo de convenio aplicado")).toBeVisible();
  await expect(page.getByRole("row", { name: /^Abonado/ })).toContainText("$ 10.000");
  await expect(page.getByRole("row", { name: /^Saldo/ })).toContainText("$ 90.000");
  await expect(page.getByRole("cell", { name: "Saldo de convenio", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aplicar saldo de convenio" })).toHaveCount(0); // ya no hay saldo
  // Lo aplicado quedó trazado y el movimiento original pasó a Aplicado.
  await page.goto(`/convenios/beneficios/${id("conv")}`);
  await expect(page.getByText("Pago en")).toBeVisible();
  await expect(page.getByTestId("fila-movimiento").first()).toContainText("Aplicado");
  // Pagar el resto en dinero genera beneficio solo sobre lo pagado en dinero (90.000 -> 9.000).
  await page.goto(`/facturacion/${facturaDos}`);
  await page.getByRole("button", { name: "Registrar abono" }).click();
  await page.getByRole("dialog", { name: "Registrar abono" }).getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByText("Abono registrado")).toBeVisible();
  expect(sql(`select "valorServicio"||'/'||beneficio from "MovimientoBeneficio" where "facturaId"='${facturaDos}' and tipo='BENEFICIO'`)).toBe("90000/9000");
});

test("anular el pago reversa el beneficio con un asiento contrario (no se borra)", async ({ page }) => {
  await page.goto(`/facturacion/${facturaUno}`);
  await page.getByRole("row", { name: /\$ 100\.000/ }).getByRole("button", { name: "Anular" }).click();
  const dlg = page.getByRole("dialog", { name: "¿Anular el pago?" });
  await dlg.getByLabel(/^Motivo/).fill("Pago registrado por error");
  await dlg.getByRole("button", { name: "Anular pago" }).click();
  await expect(page.getByText("Pago anulado")).toBeVisible();
  await page.goto(`/convenios/beneficios?cliente=${id("conv")}&servicio=${id("srv")}`);
  await expect(page.getByTestId("fila-movimiento").filter({ hasText: "Reversado" })).toHaveCount(1);
  const reversa = page.getByTestId("fila-movimiento").filter({ hasText: "· reversa" });
  await expect(reversa).toHaveCount(1);
  await expect(reversa).toContainText("-$ 10.000");
  expect(sql(`select string_agg(tipo||':'||estado||':'||beneficio, ',' order by beneficio) from "MovimientoBeneficio" where "facturaId"='${facturaUno}'`)).toBe("REVERSA:GENERADO:-10000,BENEFICIO:REVERSADO:10000");
  // Aplicar de nuevo el pago de la cuenta no duplica nada: el movimiento de la otra cuenta sigue siendo uno.
  expect(sql(`select count(*) from "MovimientoBeneficio" where "facturaId"='${facturaDos}'`)).toBe("1");
});

test("filtros por estado, mes y servicio; el CSV trae lo mismo y los totales cuadran", async ({ page }) => {
  const base = `/convenios/beneficios?cliente=${id("conv")}`;
  await page.goto(`${base}&estado=REVERSADO`);
  await expect(page.getByTestId("fila-movimiento")).toHaveCount(1);
  await expect(page.getByTestId("fila-movimiento").first()).toContainText("Reversado");
  await page.goto(`${base}&estado=GENERADO`);
  for (const f of await page.getByTestId("fila-movimiento").all()) await expect(f).toContainText("Generado");
  const mes = sql(`select mes from "MovimientoBeneficio" where "convenioId"='${id("conv")}' limit 1`);
  await page.goto(`${base}&mes=${mes}&servicio=${id("srv")}`);
  const totalPantalla = Number((await page.getByTestId("totales-movimientos").innerText()).match(/beneficio\s+(\S+\s*\S*)/)![1]!.replace(/[^\d-]/g, ""));
  const r = await page.request.get(`/convenios/beneficios/exportar?cliente=${id("conv")}&mes=${mes}&servicio=${id("srv")}`);
  expect(r.status()).toBe(200);
  expect(r.headers()["content-type"]).toContain("text/csv");
  const filas = (await r.text()).replace(/^﻿/, "").trim().split("\r\n").map((l) => l.slice(1, -1).split('","'));
  expect(filas[0]).toContain("Beneficio");
  expect(filas.slice(1).every((f) => f[3] === NOMBRE)).toBe(true);
  const suma = filas.slice(1).reduce((t, f) => t + Number(f[7]), 0);
  expect(suma).toBe(totalPantalla);
  // Sin diagnóstico ni contenido clínico: solo columnas comerciales.
  expect(filas[0]).toEqual(["Fecha de pago", "Mes", "Cliente", "Paciente", "Servicio", "Cuenta", "Valor pagado", "Beneficio", "Estado", "Tipo", "Regla"]);
  // Cuadre global del tablero: generado = liquidado + por liquidar.
  await page.goto("/convenios/beneficios");
  const n = async (t: string) => Number((await page.getByText(t, { exact: true }).first().locator("xpath=../..").locator("p").first().innerText()).replace(/[^\d-]/g, ""));
  expect(await n("Generado (neto)")).toBe((await n("Liquidado")) + (await n("Por liquidar")));
});

test("pantallas accesibles y sin scroll horizontal en móvil", async ({ page, browser, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); // axe no debe medir a media animación de entrada
  for (const ruta of [`/convenios/${id("conv")}`, "/convenios/beneficios", `/convenios/beneficios/${id("conv")}`]) {
    await page.goto(ruta);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${ruta} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
  for (const esquema of ["light", "dark"] as const) {
    const movil = await browser.newContext({ storageState: authFile("admin"), baseURL: baseURL!, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: esquema });
    const p = await movil.newPage();
    for (const ruta of [`/convenios/${id("conv")}`, "/convenios/beneficios", `/convenios/beneficios/${id("conv")}`]) {
      await p.goto(ruta);
      await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${ruta} ${esquema}`).toBe(true);
    }
    await movil.close();
  }
});

test.describe("aislamiento y roles", () => {
  test("otro centro (admin2) no ve el convenio, el detalle ni el CSV", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ storageState: authFile("admin2"), baseURL: baseURL! });
    const p = await ctx.newPage();
    expect((await p.goto(`/convenios/${id("conv")}`))?.status()).toBe(404);
    expect((await p.goto(`/convenios/beneficios/${id("conv")}`))?.status()).toBe(404);
    expect((await p.goto(`/facturacion/${facturaUno}`))?.status()).toBe(404);
    await p.goto("/convenios/beneficios");
    await expect(p.getByText(NOMBRE.toLowerCase())).toHaveCount(0);
    await expect(p.getByText(CONVENIO)).toHaveCount(0);
    const csv = await p.request.get(`/convenios/beneficios/exportar?cliente=${id("conv")}`);
    expect((await csv.text()).includes(NOMBRE)).toBe(false);
    await ctx.close();
  });

  test("recepción no accede a la configuración ni a los beneficios; sí ve el badge sin montos y no puede aplicar saldo", async () => {
    const p = await rec.newPage();
    for (const ruta of [`/convenios/${id("conv")}`, "/convenios/beneficios", `/convenios/beneficios/${id("conv")}`]) expect((await p.goto(ruta))?.status(), ruta).toBe(404);
    expect((await p.request.get("/convenios/beneficios/exportar")).status()).toBe(403);
    await p.goto(`/facturacion/${facturaDos}`);
    await expect(p.getByText("Convenio con beneficio por volumen")).toBeVisible();
    await expect(p.getByText("Saldo del convenio por volumen")).toHaveCount(0);
    await expect(p.getByRole("link", { name: "Beneficios por volumen" })).toHaveCount(0);
    await p.close();
  });

  test("el doctor remitente no accede a los beneficios", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ storageState: authFile("doctor"), baseURL: baseURL! });
    const p = await ctx.newPage();
    for (const ruta of ["/convenios/beneficios", `/convenios/beneficios/${id("conv")}`]) expect((await p.goto(ruta))?.status(), ruta).toBe(404);
    expect((await p.request.get("/convenios/beneficios/exportar")).status()).toBe(403);
    await ctx.close();
  });
});

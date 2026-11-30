import { expect, test, type Browser, type Page } from "@playwright/test";
import { authFile, PASSWORD } from "./helpers";
import { recorrerBienvenida } from "./mfa";
import { sesionQa, sql } from "./qa-usuarios";

// Consola de superadmin. Usa un centro y usuarios de prueba propios (qa-plat-*) y los borra al final; nunca toca la demo.
const ORG = "qa-plat-org";
const REC = "qa-plat-rec@plat.qa";
const ADM = "qa-plat-adm@plat.qa";
const NUEVO = "qa-plat-nuevo@plat.qa";
const ADM3 = "qa-plat-adm3@plat.qa";
let claveNuevo = "";
const RUTAS = ["/plataforma", "/plataforma/centros", `/plataforma/centros/${ORG}`, "/plataforma/superadmins", "/plataforma/solicitudes", "/plataforma/auditoria"];

function limpiar() {
  sql(`delete from "Evento" where "organizationId"='${ORG}' or detalle->>'correo' like 'q***@plat.qa';
       delete from "ConfigCentro" where "organizationId"='${ORG}';
       delete from "Organization" where id='${ORG}';
       delete from "User" where email in ('${REC}','${ADM}','${NUEVO}','${ADM3}');`);
}
function sembrar() {
  limpiar();
  sql(`do $$ declare pw text; begin
    select a.password into pw from "Account" a join "User" u on u.id=a."userId" where u.email='admin@radex.demo' and a."providerId"='credential';
    insert into "Organization"(id,name,slug) values ('${ORG}','QA Plataforma','qa-plat');
    insert into "ConfigCentro"("organizationId","tipoCentro") values ('${ORG}','CENTRO_RADIOLOGICO');
    insert into "User"(id,name,email,"emailVerified","twoFactorEnabled","updatedAt") values ('qa-plat-u1','QA Recepcion','${REC}',true,false,now()),('qa-plat-u2','QA Admin Plat','${ADM}',true,true,now());
    insert into "Account"(id,"accountId","providerId","userId",password,"updatedAt") values ('qa-plat-a1','qa-plat-u1','credential','qa-plat-u1',pw,now()),('qa-plat-a2','qa-plat-u2','credential','qa-plat-u2',pw,now());
    insert into "Member"(id,"organizationId","userId",role) values ('qa-plat-m1','${ORG}','qa-plat-u1','recepcion'),('qa-plat-m2','${ORG}','qa-plat-u2','admin_tenant');
    insert into "TwoFactor"(id,secret,"backupCodes","userId") values ('qa-plat-t2','x','x','qa-plat-u2');
  end $$;`);
}
async function loginRec(browser: Browser, baseURL: string, correo = REC, clave = PASSWORD, esperar = (u: URL) => !u.pathname.startsWith("/ingresar")) {
  const ctx = await browser.newContext({ baseURL });
  const page = await ctx.newPage();
  for (let i = 0; i < 6; i++) {
    await page.goto("/ingresar");
    await page.getByLabel("Correo").fill(correo);
    await page.getByLabel("Contraseña").fill(clave);
    const resp = page.waitForResponse((r) => r.url().includes("/api/auth/sign-in/email"));
    await page.getByRole("button", { name: "Ingresar" }).click();
    const s = (await resp).status();
    if (s === 429) { await new Promise((r) => setTimeout(r, 30_000)); continue; }
    expect(s).toBe(200);
    await page.waitForURL(esperar);
    return { ctx, page };
  }
  throw new Error("429 persistente");
}
const abrir = async (page: Page, boton: string) => { await page.getByRole("button", { name: boton, exact: true }).click(); };

test.describe.configure({ mode: "serial" });
test.beforeAll(sembrar);
test.afterAll(limpiar);

test.describe("superadmin", () => {
  test.use({ storageState: authFile("superadmin") });

  test("crear superadmin muestra la clave una sola vez y no la guarda en claro", async ({ page }) => {
    await page.goto("/plataforma/superadmins");
    await abrir(page, "Nuevo superadmin");
    await page.getByLabel("Nombre").fill("QA Nuevo Super");
    await page.getByLabel("Correo").fill(NUEVO);
    await page.getByRole("button", { name: "Guardar" }).click();
    const clave = (await page.getByTestId("clave-temporal").textContent())!.trim();
    expect(clave).toMatch(/^[A-HJ-NP-Za-km-z2-9]{16}$/);
    claveNuevo = clave;
    await page.getByRole("button", { name: "Listo" }).click();
    await page.reload();
    await expect(page.getByText(NUEVO)).toBeVisible();
    await expect(page.getByText(clave)).toHaveCount(0);
    expect(sql(`select count(*) from "User" where email='${NUEVO}' and role='admin' and "debeCambiarClave" and "emailVerified"`)).toBe("1");
    expect(sql(`select count(*) from "Account" a join "User" u on u.id=a."userId" where u.email='${NUEVO}' and a.password=${"'" + clave + "'"}`)).toBe("0");
    expect(sql(`select count(*) from "Evento" where tipo='plataforma.superadmin_creado' and detalle::text like '%${clave}%'`)).toBe("0");
    expect(sql(`select count(*) from "Evento" where tipo='plataforma.superadmin_creado' and detalle->>'correo'='q***@plat.qa'`)).toBe("1");
  });


  test("onboarding: superadmin nuevo con clave temporal cambia clave, activa 2FA, guarda códigos y llega a /plataforma", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    const { ctx, page } = await loginRec(browser, baseURL!, NUEVO, claveNuevo, (u) => u.pathname !== "/ingresar");
    await page.goto("/plataforma");
    await expect(page).toHaveURL(/\/bienvenida/);
    await expect(page.getByText("Paso 1 de 5")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("antes de empezar");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await recorrerBienvenida(page, null, { clave: claveNuevo });
    await expect(page).toHaveURL(/\/plataforma/);
    expect(sql(`select "twoFactorEnabled"::text || ' ' || "debeCambiarClave"::text from "User" where email='${NUEVO}'`)).toBe("true false");
    await ctx.close();
  });

  test("no puede quitarse el rol a sí mismo", async ({ page }) => {
    await page.goto("/plataforma/superadmins");
    const fila = page.getByTestId("superadmin").filter({ hasText: "(tú)" });
    await fila.getByRole("button", { name: /Quitar el rol de superadmin/ }).click();
    await page.getByRole("button", { name: "Quitar rol", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("propio rol");
    expect(sql(`select count(*) from "User" where email='superadmin@dentview.demo' and role='admin'`)).toBe("1");
  });

  test("el nuevo superadmin se puede quitar (otro, no yo)", async ({ page }) => {
    await page.goto("/plataforma/superadmins");
    const fila = page.getByTestId("superadmin").filter({ hasText: NUEVO });
    await fila.getByRole("button", { name: /Quitar el rol de superadmin/ }).click();
    await page.getByRole("button", { name: "Quitar rol", exact: true }).click();
    await expect(page.getByTestId("superadmin").filter({ hasText: NUEVO })).toHaveCount(0);
  });

  test("detalle del centro: datos, métricas y miembros con 2FA", async ({ page }) => {
    await page.goto(`/plataforma/centros/${ORG}`);
    await expect(page.getByRole("heading", { name: "QA Plataforma", level: 2 })).toBeVisible();
    await expect(page.getByTestId("miembro")).toHaveCount(2);
    await expect(page.getByTestId("miembro").filter({ hasText: ADM })).toContainText("2FA activo");
    await page.goto("/plataforma/centros?q=qa-plat");
    await expect(page.getByRole("link", { name: "QA Plataforma", exact: true })).toBeVisible();
  });

  test("restablecer 2FA de un miembro", async ({ page }) => {
    await page.goto(`/plataforma/centros/${ORG}`);
    await page.getByRole("button", { name: "Restablecer 2FA de QA Admin Plat" }).click();
    await page.getByRole("button", { name: "Restablecer 2FA", exact: true }).click();
    await expect(page.getByTestId("miembro").filter({ hasText: ADM })).toContainText("Sin 2FA");
    expect(sql(`select count(*) from "TwoFactor" where "userId"='qa-plat-u2'`)).toBe("0");
  });

  test("no deja el centro sin administrador", async ({ page }) => {
    await page.goto(`/plataforma/centros/${ORG}`);
    await page.getByRole("button", { name: "Quitar a QA Admin Plat del centro" }).click();
    await page.getByRole("button", { name: "Quitar del centro", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("sin administrador");
    expect(sql(`select count(*) from "Member" where "organizationId"='${ORG}' and role='admin_tenant'`)).toBe("1");
  });

  test("suspender bloquea a los miembros y reactivar los devuelve", async ({ page, browser, baseURL }) => {
    const rec = await loginRec(browser, baseURL!);
    await rec.page.goto("/inicio");
    await expect(rec.page).toHaveURL(/\/inicio/);

    await page.goto(`/plataforma/centros/${ORG}`);
    await page.getByRole("button", { name: "Suspender QA Plataforma" }).click();
    await page.getByLabel("Motivo de la suspensión").fill("Prueba E2E");
    await page.getByRole("button", { name: "Suspender", exact: true }).click();
    await expect(page.getByText("Suspendido").first()).toBeVisible();

    await rec.page.goto("/inicio");
    await expect(rec.page).toHaveURL(/\/suspendido/);
    await expect(rec.page.getByRole("heading", { name: "Tu centro está suspendido" })).toBeVisible();
    await expect(rec.page.getByText("Contacta a Mesial Hub")).toBeVisible();

    await page.getByRole("button", { name: "Reactivar QA Plataforma" }).click();
    await page.getByRole("button", { name: "Reactivar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Suspender QA Plataforma" })).toBeVisible();
    await rec.page.goto("/inicio");
    await expect(rec.page).toHaveURL(/\/inicio/);
    await rec.ctx.close();
  });

  test("la auditoría muestra los eventos", async ({ page }) => {
    await page.goto(`/plataforma/auditoria?centro=${ORG}`);
    for (const t of ["plataforma.centro_suspendido", "plataforma.centro_reactivado", "plataforma.miembro_2fa_restablecido"]) {
      await expect(page.locator(`[data-testid=evento][data-tipo="${t}"]`).first()).toBeVisible();
    }
    await page.goto("/plataforma/auditoria?tipo=plataforma.superadmin_creado");
    await expect(page.locator("[data-testid=evento]").first()).toContainText("Superadmin creado");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
  test("onboarding: admin_tenant con clave propia solo ve el paso de 2FA", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    sql(`do $$ declare pw text; begin
      select a.password into pw from "Account" a join "User" u on u.id=a."userId" where u.email='admin@radex.demo' and a."providerId"='credential';
      insert into "User"(id,name,email,"emailVerified","twoFactorEnabled","updatedAt") values ('qa-plat-u3','QA Admin Tres','${ADM3}',true,false,now());
      insert into "Account"(id,"accountId","providerId","userId",password,"updatedAt") values ('qa-plat-a3','qa-plat-u3','credential','qa-plat-u3',pw,now());
      insert into "Member"(id,"organizationId","userId",role) values ('qa-plat-m3','${ORG}','qa-plat-u3','admin_tenant');
    end $$;`);
    const { ctx, page } = await loginRec(browser, baseURL!, ADM3, PASSWORD, (u) => u.pathname !== "/ingresar");
    await page.goto("/inicio");
    await expect(page).toHaveURL(/\/bienvenida/);
    await expect(page.getByText("Paso 1 de 4")).toBeVisible();
    await recorrerBienvenida(page, null);
    await expect(page).toHaveURL(/\/inicio/);
    await ctx.close();
  });
});

test.describe("sin acceso", () => {
  test.describe("admin_tenant", () => {
    test.use({ storageState: authFile("admin") });
    for (const r of RUTAS) test(`${r} → 404`, async ({ page }) => { expect((await page.goto(r))?.status()).toBe(404); });
  });
  test("recepción → 404", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, storageState: await sesionQa(browser, "recepcion", baseURL!) });
    const page = await ctx.newPage();
    for (const r of RUTAS) expect((await page.goto(r))?.status(), r).toBe(404);
    await ctx.close();
  });
});

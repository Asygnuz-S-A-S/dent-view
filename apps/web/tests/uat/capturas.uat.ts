import { expect, test, type Page } from "@playwright/test";
import { authFile, CBCT_UID, leerEstado } from "../e2e/helpers";
import { enlaceResultadosValido, sesionQa } from "../e2e/qa-usuarios";

// Auditoría de marca L6: capturas por perfil x tamaño x tema x preferencia en test-results/uat/. Se corre con UAT=1 (no suma al total de E2E).
// En cada página: sin scroll horizontal y sin el texto "dent-view". Recepción además no ve contenido clínico (regla M5).
const TAMAÑOS = [390, 768, 1280];
const PUBLICAS = ["/", "/demo", "/privacidad", "/ingresar", "/recuperar", "/resultados/token-invalido", "/valoracion/token-invalido", "/presupuesto/token-invalido", "/baja/token-invalido", "/verificar/codigo-invalido", "/pago-simulado/pago-invalido"];
const PRIVADAS = ["/inicio", "/agenda", "/ordenes", "/estudios", "/informes", "/evoluciones", "/planes", "/facturacion", "/ajustes"];
const RECEPCION = ["/inicio", "/agenda", "/ordenes", "/pacientes"];
const PASADAS = [
  { nombre: "normal", movimiento: "no-preference", transparencia: "no-preference" },
  { nombre: "sin-movimiento", movimiento: "reduce", transparencia: "no-preference" },
  { nombre: "sin-transparencia", movimiento: "no-preference", transparencia: "reduce" },
] as const;

const PERFILES: [string, "admin" | "doctor" | "superadmin" | "recepcion" | "especialista" | null, string[]][] = [
  ["visitante", null, PUBLICAS],
  ["admin", "admin", PRIVADAS],
  ["doctor", "doctor", PRIVADAS],
  ["recepcion", "recepcion", RECEPCION],
  ["radiologo", "especialista", PRIVADAS],
  ["superadmin", "superadmin", ["/inicio", "/plataforma"]],
];

async function auditar(page: Page, perfil: string, ruta: string) {
  const r = await page.goto(ruta);
  await page.waitForLoadState("networkidle");
  const medidas = await page.evaluate(() => ({ sc: document.documentElement.scrollWidth, cl: document.documentElement.clientWidth, txt: document.body.innerText }));
  expect(medidas.sc, `${perfil}${ruta}: scroll horizontal`).toBeLessThanOrEqual(medidas.cl);
  expect(medidas.txt, `${perfil}${ruta}: aparece "dent-view"`).not.toMatch(/dent-view/i);
  if (perfil === "recepcion") expect(medidas.txt, `recepción${ruta}: contenido clínico`).not.toMatch(/hallazgo|evoluci[oó]n cl|informe radiol|impresi[oó]n diagn/i);
  return r;
}

for (const [perfil, rol, rutas] of PERFILES) {
  test.describe(perfil, () => {
    test.use({ storageState: rol && rol !== "recepcion" && rol !== "especialista" ? authFile(rol) : { cookies: [], origins: [] } });
    for (const pasada of PASADAS) {
      for (const ancho of TAMAÑOS) {
        for (const esquema of ["light", "dark"] as const) {
          // Las pasadas de accesibilidad solo a 390 y 1280 para acotar el tiempo.
          if (pasada.nombre !== "normal" && ancho === 768) continue;
          test(`${perfil} ${pasada.nombre} ${ancho} ${esquema}`, async ({ browser, baseURL }) => {
            test.setTimeout(240_000);
            const estado = rol === "recepcion" || rol === "especialista" ? await sesionQa(browser, rol === "recepcion" ? "recepcion" : "especialista", baseURL!) : rol ? authFile(rol) : { cookies: [], origins: [] };
            const ctx = await browser.newContext({ storageState: estado, baseURL, viewport: { width: ancho, height: 844 }, colorScheme: esquema, reducedMotion: pasada.movimiento });
            const page = await ctx.newPage();
            const cdp = await ctx.newCDPSession(page);
            await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: pasada.transparencia }] });
            const lista = [...rutas];
            let valido: ReturnType<typeof enlaceResultadosValido> | null = null;
            if (perfil === "visitante") { valido = enlaceResultadosValido(leerEstado().informeId!); lista.push(valido.ruta); }
            try {
              for (const ruta of lista) {
                await auditar(page, perfil, ruta);
                if (pasada.transparencia === "reduce") {
                  const translucidas = await page.evaluate(() => [...document.querySelectorAll(".vidrio,.vidrio-grueso")].filter((e) => getComputedStyle(e).backdropFilter !== "none").length);
                  expect(translucidas, `${perfil}${ruta}: vidrio con blur pese a prefers-reduced-transparency`).toBe(0);
                }
                const slug = ruta === "/" ? "_raiz" : ruta.replace(/\//g, "_");
                await page.screenshot({ path: `test-results/uat/${perfil}/${pasada.nombre}-${ancho}-${esquema}${slug.slice(0, 60)}.png`, fullPage: true });
              }
            } finally {
              valido?.limpiar();
              await ctx.close();
            }
          });
        }
      }
    }
  });
}

// Visor con un estudio de la demo: marca nueva y retorno, en escritorio y en móvil.
for (const ancho of [1280, 390]) {
  test(`visor ${ancho}`, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ storageState: authFile("admin"), baseURL, viewport: { width: ancho, height: ancho === 390 ? 844 : 800 }, hasTouch: ancho === 390, isMobile: ancho === 390 });
    const page = await ctx.newPage();
    await page.goto(`/visor/viewer?StudyInstanceUIDs=${CBCT_UID}`);
    await page.waitForSelector("canvas", { timeout: 40_000 });
    await page.waitForTimeout(3_000);
    await expect(page).toHaveTitle(/Mesial Hub/);
    await expect(page.getByRole("link", { name: "Volver a Mesial Hub" })).toBeVisible();
    expect(await page.getByText("dent-view").count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/uat/visor/${ancho}-retorno.png` });
    // «Acerca de»: engranaje de la esquina superior derecha del visor.
    const omitir = page.getByText("Omitir todo");
    if (await omitir.isVisible().catch(() => false)) await omitir.click();
    await page.mouse.click(ancho - 22, 23);
    // El menú trae «Acerca de» (sin marca); el diálogo que abre es el que debe nombrar el producto.
    await page.getByRole("menuitem", { name: "Acerca de" }).click({ timeout: 10_000 });
    await expect(page.getByText("Acerca de Mesial Hub")).toBeVisible();
    await expect(page.getByRole("dialog")).toContainText("Mesial Hub");
    await page.screenshot({ path: `test-results/uat/visor/${ancho}-acerca-de.png` });
    await ctx.close();
  });
}

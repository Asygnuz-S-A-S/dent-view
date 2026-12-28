// Capturas reales de la demo local para el sitio y el login: `DEMO_CLAVE=… npx tsx scripts/marca/capturas.ts [id…]`.
// Solo lee la app (no toca la base). Salida: public/marca/capturas/<id>-<ancho>.{avif,webp} con dos anchos por captura (el mostrado y uno mayor para pantallas densas), <= 150 KB cada archivo (portada <= 200 KB); el script falla si alguno se pasa.
// Para sumar una captura (L4) basta con añadir una escena. Los nombres de pacientes de Lumia son ficticios y quedan legibles; solo se difuminan los enlaces a /pacientes y el pie del menú (usuario en sesión).
import fs from "node:fs";
import { chromium, type Page } from "@playwright/test";
import sharp from "sharp";

const BASE = process.env.CAPTURAS_URL ?? "http://localhost:8080";
const CLAVE = process.env.DEMO_CLAVE;
// Alternativa al login: storageState de Playwright ya autenticado, uno por escena (CAPTURAS_ESTADO_AGENDA, CAPTURAS_ESTADO_VISOR, … = CAPTURAS_ESTADO_<ID en mayúsculas, "-" a "_">) o CAPTURAS_ESTADO si todas las escenas pedidas son del mismo usuario.
const estadoDe = (id: string) => process.env[`CAPTURAS_ESTADO_${id.toUpperCase().replace(/-/g, "_")}`] ?? process.env.CAPTURAS_ESTADO;
const SALIDA = "public/marca/capturas";
const MAX_BYTES = 150 * 1024;
const ESCRITORIO = { width: 1280, height: 800 };
const MOVIL = { width: 390, height: 844 };

// salida: [ancho, alto] del archivo grande (960x600 por defecto); el chico mide 640 (escritorio) o 240 (móvil) de ancho y marco-dispositivo los usa en srcset. region: por defecto la ventana completa.
type Escena = { id: string; correo: string; centro: string; viewport?: { width: number; height: number }; salida?: [number, number]; maxBytes?: number; preparar: (p: Page) => Promise<void>; region?: (p: Page) => Promise<Buffer> };

const LUMIA = "Lumia Imágenes Dentales";
const ALEJANDRO = "Alejandro Restrepo Odontología";
const abrirPrimero = (lista: string, prefijo: string, excluir = "") => async (p: Page) => {
  await p.goto(lista);
  const href = await p.locator(`a[href^="${prefijo}"]:not([href="${excluir}"])`).first().getAttribute("href", { timeout: 15_000 });
  await p.goto(href!);
};
// Primer elemento de la lista cuyo detalle cumple `ok` (p. ej. una evolución firmada o una orden con RIPS generado).
const primeroQue = (lista: string, prefijo: string, excluir: string, sufijo: string, ok: (p: Page) => Promise<boolean>) => async (p: Page) => {
  await p.goto(lista);
  const hrefs = await p.locator(`a[href^="${prefijo}"]:not([href="${excluir}"])`).evaluateAll((l) => [...new Set(l.map((a) => a.getAttribute("href")!))].slice(0, 25));
  for (const h of hrefs) {
    await p.goto(h + sufijo);
    await p.waitForLoadState("networkidle");
    if (await ok(p)) return;
  }
  throw new Error(`Ningún detalle de ${lista} cumple la condición`);
};
// Agenda de Lumia con un día cargado (>= 4 citas en >= 2 salas): la usan agenda, portada y portada-movil.
const diaConCitas = async (p: Page) => {
  for (let i = 0; i < 15; i++) {
    const dia = new Date(Date.now() - 5 * 3_600_000 + i * 86_400_000).toISOString().slice(0, 10); // Bogotá = UTC-5
    await p.goto(`/agenda?fecha=${dia}`);
    await p.locator("button[aria-label^='Agendar en']").first().waitFor({ timeout: 15_000 });
    const citas = p.locator("div.surgir.absolute.text-xs");
    const salas = await citas.evaluateAll((els) => new Set(els.map((e) => e.parentElement)).size);
    if ((await citas.count()) >= 4 && salas >= 2) return;
  }
  throw new Error("Lumia no tiene un día con >= 4 citas en >= 2 salas en los próximos 15 días");
};
// Tablero de Inicio (necesita citas de hoy en la demo): la primera imagen de la landing.
const tablero = async (p: Page) => { await p.goto("/inicio"); await p.locator("#titulo-cita").waitFor({ timeout: 15_000 }); };
// La captura es pública y los centros de la demo llevan nombres de negocios reales: en la imagen salen con nombre y logo ficticios.
const FICTICIOS: [string, string][] = [["Lumia Imágenes Dentales", "Prisma Radiología Oral"], ["Radia Centro Radiológico", "Radiología Brisa"], ["Alejandro Restrepo Odontología", "Clínica Nogal"], ["Orion Laboratorio Dental", "Laboratorio Marfil"], ["Alejandro Restrepo", "Camilo Herrera"]];
const anonimizar = (p: Page) => p.evaluate((pares) => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) for (const [real, ficticio] of pares) w.currentNode.nodeValue = w.currentNode.nodeValue!.replace(new RegExp(real, "gi"), ficticio);
  const centro = pares.find(([, f]) => document.body.innerText.includes(f))?.[1] ?? "Mesial";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0D1B26"/><text x="32" y="44" font-family="system-ui" font-size="34" font-weight="700" fill="#fff" text-anchor="middle">${centro.replace(/^(Clínica|Laboratorio|Radiología) /, "")[0]}</text></svg>`;
  for (const img of document.querySelectorAll<HTMLImageElement>("[data-sidebar] img[src^='data:'], header img[src^='data:']")) img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return document.body.innerText;
}, FICTICIOS);
// La panorámica sintética de la demo (PX): el CBCT sintético es de 96 px y no da una imagen reconocible. Se captura la pantalla completa del visor (barra de herramientas incluida).
const arcada = async (p: Page) => {
  await p.goto("/estudios");
  if (p.viewportSize()!.width >= 768) await p.getByText(LUMIA).first().waitFor({ timeout: 15_000 }); // el visor OHIF no muestra el centro: se valida aquí (en móvil el menú está oculto y la cuenta demo ya fija el centro)
  await p.locator('a[href^="/visor/viewer"]').first().waitFor({ timeout: 15_000 });
  // Sube por el DOM desde cada enlace hasta la fila que lo contiene: la que dice solo "Panorámica" (no "+ cefalométrica").
  const href = await p.locator('a[href^="/visor/viewer"]').evaluateAll((as) => {
    for (const a of as) {
      for (let e: HTMLElement | null = a as HTMLElement; e; e = e.parentElement) {
        const t = e.innerText;
        if (t.split("Abrir visor").length > 2) break;
        if (/\bPX\b/.test(t) && /Panorámica(?! \+)/.test(t) && !/cefal/i.test(t)) return a.getAttribute("href");
      }
    }
    return null;
  });
  if (!href) throw new Error("visor: no hay una panorámica en la demo");
  await p.goto(href);
  await p.locator("canvas").first().waitFor({ timeout: 30_000 });
  await p.waitForTimeout(7_000); // OHIF pinta la imagen después de cargar el estudio
  await p.getByText("Omitir todo").click({ timeout: 3_000 }).catch(() => {}); // tutorial de primera vez
  await p.waitForTimeout(1_500);
};
const escenas: Escena[] = [
  {
    id: "agenda",
    centro: LUMIA,
    correo: "recepcion@lumia.ejemplo.invalid", // recepción: la agenda no lleva contenido clínico (M5)
    preparar: diaConCitas,
    // La rejilla baja hasta la mañana cargada (la portada muestra el inicio del día).
    region: async (p) => {
      await p.locator("div.overflow-auto.rounded-3xl").first().evaluate((r) => { r.scrollTop = 330; });
      await p.waitForTimeout(300);
      return p.screenshot();
    },
  },
  {
    id: "visor",
    centro: "Lumia Imágenes Dentales",
    correo: "radiologo1@lumia.ejemplo.invalid",
    preparar: arcada,
  },
  // L4: resto de módulos. Cuentas y centros de la demo (scripts/demo/README.md); las páginas se capturan completas.
  { id: "orden", centro: LUMIA, correo: "recepcion@lumia.ejemplo.invalid", preparar: abrirPrimero("/ordenes", "/ordenes/", "/ordenes/nueva") },
  { id: "informe", centro: LUMIA, correo: "radiologo1@lumia.ejemplo.invalid", preparar: primeroQue("/informes", "/informes/", "", "", async (p) => (await p.getByText(/Emitid/).count()) > 0) }, // uno ya emitido (inmodificable)
  {
    id: "evolucion", centro: ALEJANDRO, correo: "admin@alejandro-restrepo.ejemplo.invalid", // el radiológico no tiene evolución (tipo-centro.ts)
    // Ficha de un paciente con una evolución firmada: solo la sección de evoluciones (la lista de /pacientes no la muestra).
    preparar: primeroQue("/pacientes", "/pacientes/", "/pacientes/nuevo", "?tab=evolucion", async (p) => (await p.locator('ol[aria-label="Evoluciones clínicas"] li').count()) > 0 && (await p.getByText(/Firmada con/).count()) > 0),
    region: async (p) => {
      await p.addStyleTag({ content: "header.barra-flotante { display: none !important; }" }); // la barra flotante taparía la sección
      return p.locator('section[aria-label="Evolución clínica del paciente"]').screenshot();
    },
  },
  // El plan que se propone y se presenta al paciente es el presupuesto con sus fases (la lista /planes de la demo está vacía): uno aceptado.
  { id: "plan", centro: ALEJANDRO, correo: "admin@alejandro-restrepo.ejemplo.invalid", preparar: primeroQue("/presupuestos", "/presupuestos/", "/presupuestos/nuevo", "", async (p) => (await p.getByText(/Aceptad/).count()) > 0) },
  {
    id: "factura-rips", centro: ALEJANDRO, viewport: { width: 1500, height: 940 }, correo: "admin@alejandro-restrepo.ejemplo.invalid",
    // Orden con RIPS ya generado: pestaña RIPS con su lista de verificación y los envíos (la factura vive en la pestaña "Factura" de la misma orden).
    preparar: async (p) => {
      await primeroQue("/ordenes?rips=lista", "/ordenes/", "/ordenes/nueva", "?tab=rips", async (x) => (await x.getByText("Historial de envíos").count()) > 0 && (await x.getByText("Aún no se ha generado").count()) === 0)(p);
      // El select "Profesional que atiende" muestra el id interno del usuario (deuda de la app, fuera de L4): se difumina; y los textos largos de los selects se recortan para que no se encimen.
      await p.addStyleTag({ content: "#rips-profesional { filter: blur(6px) !important; } [data-slot=select-trigger] { overflow: hidden !important; } [data-slot=select-trigger] > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }" });
    },
  },
  // L5: trabajos del laboratorio por estado (inicio de Orion, sin montos): la usa /demo en la pestaña Laboratorio.
  { id: "laboratorio", centro: "Orion Laboratorio Dental", correo: "admin@orion-laboratorio.ejemplo.invalid", preparar: async (p) => { await p.goto("/inicio"); await p.getByText("Trabajos recientes").waitFor({ timeout: 15_000 }); } },
  { id: "visor-movil", centro: LUMIA, correo: "radiologo1@lumia.ejemplo.invalid", viewport: MOVIL, salida: [480, 1040], preparar: arcada },
  { id: "portada", centro: LUMIA, correo: "recepcion@lumia.ejemplo.invalid", salida: [960, 600], maxBytes: 200 * 1024, preparar: tablero },
  { id: "portada-movil", centro: LUMIA, correo: "recepcion@lumia.ejemplo.invalid", viewport: MOVIL, salida: [480, 1040], maxBytes: 200 * 1024, preparar: tablero },
];

async function ingresar(p: Page, correo: string) {
  for (let i = 0; i < 6; i++) {
    await p.goto("/ingresar");
    await p.getByLabel("Correo").fill(correo);
    await p.getByLabel("Contraseña").fill(CLAVE!);
    const r = p.waitForResponse((x) => x.url().includes("/api/auth/sign-in/email"));
    await p.getByRole("button", { name: "Ingresar" }).click();
    const status = (await r).status();
    if (status === 429) { await new Promise((x) => setTimeout(x, 30_000)); continue; }
    if (status !== 200) throw new Error(`Login ${correo}: ${status}`);
    await p.waitForURL((u) => !u.pathname.startsWith("/ingresar"));
    return;
  }
  throw new Error(`Login ${correo}: 429 persistente`);
}

// og.png 1200x630: logo blanco del kit (sin modificar) sobre tinta. Se genera con `npx tsx scripts/marca/capturas.ts og` (no necesita sesión).
async function og() {
  const logo = await sharp("public/marca/mesial-hub-horizontal-blanco.svg", { density: 300 }).resize({ width: 760 }).png().toBuffer();
  const buf = await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#0D1B26" } }).composite([{ input: logo, gravity: "centre" }]).png({ palette: true, quality: 80 }).toBuffer();
  if (buf.length > 300 * 1024) throw new Error(`og.png pesa ${buf.length} B (máx 307200)`);
  fs.writeFileSync("public/marca/og.png", buf);
  console.log("og: 1200x630");
}

async function main() {
  if (process.argv[2] === "og") return og();
  
  const pedidas = process.argv.slice(2);
  const browser = await chromium.launch();
  fs.mkdirSync(SALIDA, { recursive: true });
  for (const f of fs.readdirSync(SALIDA)) if (/^[a-z-]+\.(avif|webp)$/.test(f) && (!pedidas.length || pedidas.includes(f.replace(/-\d+\.(avif|webp)$/, "")))) fs.rmSync(`${SALIDA}/${f}`); // quita los marcadores y los nombres viejos (<id>.avif)
  for (const e of escenas.filter((x) => !pedidas.length || pedidas.includes(x.id))) {
    const ESTADO = estadoDe(e.id);
    if (!CLAVE && !ESTADO) throw new Error(`${e.id}: falta DEMO_CLAVE o CAPTURAS_ESTADO_${e.id.toUpperCase().replace(/-/g, "_")} en el entorno`);
    const ctx = await browser.newContext({ baseURL: BASE, viewport: e.viewport ?? ESCRITORIO, deviceScaleFactor: 2, colorScheme: "light", ...(ESTADO ? { storageState: ESTADO } : {}) });
    const p = await ctx.newPage();
    if (!ESTADO) await ingresar(p, e.correo);
    await e.preparar(p);
    await p.waitForLoadState("networkidle");
    // Falla si la sesión no es del centro de demo esperado (la captura queda pública).
    if (!e.id.startsWith("visor") && (e.viewport ?? ESCRITORIO).width >= 768) await p.getByText(e.centro).first().waitFor({ timeout: 10_000 });
    // Enmascara nombres y documentos de pacientes: la captura queda pública.
    await p.addStyleTag({ content: 'a[href^="/pacientes/"]:not([data-slot=button]) { filter: blur(6px) !important; }' });
    // La captura es pública: falla si aparece algo de la cuenta de prueba.
    const texto = await p.locator("body").innerText();
    if (/Qa |Radex|\bqa-[a-z]+/i.test(texto)) throw new Error(`${e.id}: la página contiene datos de la cuenta de prueba ("Qa ", "Radex" o "qa-…")`);
    // Solo centros de la demo: el nombre del centro esperado ya se validó arriba; cualquier otro "X Imágenes/Odontología/Laboratorio/Centro" ajeno se rechaza.
    for (const m of texto.replace(/Lumia Imágenes Dentales|Radia Centro Radiológico|Alejandro Restrepo Odontología|Orion Laboratorio Dental/g, "").match(/\b[A-ZÁÉÍÓÚ][\wáéíóú]+ (?:Imágenes Dentales|Centro Radiológico|Odontología|Laboratorio Dental)\b/g) ?? []) throw new Error(`${e.id}: centro ajeno a la demo ("${m}")`);
    if (/Lumia|Radia\b|Alejandro|Restrepo Odonto|Orion/i.test(await anonimizar(p))) throw new Error(`${e.id}: queda un nombre real en la página`);
    await p.waitForTimeout(400);
    const png = await (e.region ?? ((x: Page) => x.screenshot()))(p);
    await ctx.close();
    const [ancho, alto] = e.salida ?? [960, 600];
    const tope = e.maxBytes ?? MAX_BYTES;
    for (const w of [ancho >= 900 ? 640 : 240, ancho]) {
      const h = Math.round((alto * w) / ancho);
      const img = sharp(png).resize(w, h, { fit: "cover", position: "top" });
      // Baja la calidad por pasos hasta entrar en el tope; si ni así cabe, la escena falla.
      for (const [ext, hacer] of [["avif", (q: number) => img.clone().avif({ quality: q })], ["webp", (q: number) => img.clone().webp({ quality: q })]] as const) {
        let buf = Buffer.alloc(0);
        for (const q of ext === "avif" ? [65, 52, 42] : [80, 70, 60]) { buf = await hacer(q).toBuffer(); if (buf.length <= tope) break; }
        if (buf.length > tope) throw new Error(`${e.id}-${w}.${ext} pesa ${buf.length} B (máx ${tope})`);
        fs.writeFileSync(`${SALIDA}/${e.id}-${w}.${ext}`, buf);
      }
    }
    console.log(`${e.id}: ${ancho}x${alto}`);
  }
  await browser.close();
}
main().catch((err) => { console.error(String(err.message ?? err)); process.exit(1); });

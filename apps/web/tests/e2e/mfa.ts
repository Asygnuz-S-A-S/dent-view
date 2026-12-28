import fs from "node:fs";
import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { expect, type Page } from "@playwright/test";
import { PASSWORD, type Rol } from "./helpers";

// MFA de los usuarios demo (admin_tenant y superadmin lo tienen obligatorio).
// El secreto TOTP lo crea la primera corrida al activar el MFA desde /perfil y se guarda SOLO en tests/e2e/.auth/
// (gitignored, permisos 0600). Si se pierde, desactiva el MFA de ese usuario en la base de pruebas (ver README).
const archivo = (rol: Rol) => `tests/e2e/.auth/totp-${rol}.txt`;
// La clave que muestra /bienvenida (y la URI otpauth) viene en base32; createOTP espera el secreto ya decodificado.
const totp = (rol: Rol) => createOTP(base32.decode(fs.readFileSync(archivo(rol), "utf8").trim().toUpperCase())).totp();

/** Envía un formulario de código y reintenta si el límite de /two-factor/* (3 cada 10 s) responde 429. */
async function enviarCodigo(page: Page, campo: string, rol: Rol, boton?: string) {
  for (let intento = 0; intento < 4; intento++) {
    await page.locator(campo).fill(await totp(rol));
    if (boton) await page.getByRole("button", { name: boton, exact: true }).click(); // sin botón: el campo se envía solo al sexto dígito
    const limite = page.getByRole("alert").filter({ hasText: "Demasiados intentos" });
    const ok = await limite.waitFor({ timeout: 3_000 }).then(() => false, () => true);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 11_000));
  }
  throw new Error(`MFA ${rol}: 429 persistente`);
}

/** Después de correo + contraseña: resuelve el paso de código o, si el rol lo exige y aún no está activo, lo activa en /bienvenida. */
export async function completarMfa(page: Page, rol: Rol) {
  await page.waitForURL((u) => !u.pathname.startsWith("/ingresar") || u.pathname === "/ingresar/2fa");
  if (new URL(page.url()).pathname === "/ingresar/2fa") {
    if (!fs.existsSync(archivo(rol))) throw new Error(`${rol} tiene MFA activo pero falta ${archivo(rol)} (ver README, sección MFA en E2E)`);
    await enviarCodigo(page, "#codigo", rol);
    await page.waitForURL((u) => !u.pathname.startsWith("/ingresar"));
    return;
  }
  await page.goto("/inicio");
  if (new URL(page.url()).pathname !== "/bienvenida") return;
  await recorrerBienvenida(page, rol, { guardarSecreto: true });
}

/** Recorre el asistente /bienvenida desde el paso de MFA (la clave, si hace falta, la cambia el llamador antes). Devuelve el secreto TOTP. */
export async function recorrerBienvenida(page: Page, rol: Rol | null, o: { guardarSecreto?: boolean; clave?: string } = {}) {
  await page.getByRole("button", { name: "Empezar" }).click();
  if (o.clave && (await page.getByRole("heading", { name: /Cambia tu contraseña temporal/ }).isVisible())) {
    await page.locator("#actual").fill(o.clave);
    await page.locator("#nueva").fill(`${PASSWORD}-nueva`);
    await page.locator("#confirmacion").fill(`${PASSWORD}-nueva`);
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  }
  await expect(page.getByRole("heading", { name: /Activa la verificación en dos pasos/ })).toBeVisible();
  if (await page.locator("#clave-mfa").isVisible()) await page.locator("#clave-mfa").fill(o.clave ? `${PASSWORD}-nueva` : PASSWORD);
  await page.getByRole("button", { name: /Configurar|Generar código QR/ }).click();
  const secreto = (await page.getByText("¿No puedes escanearlo?").locator("code").textContent())!.trim();
  if (rol && o.guardarSecreto) fs.writeFileSync(archivo(rol), secreto, { mode: 0o600 });
  if (rol) await enviarCodigo(page, "#codigo-mfa", rol, "Activar");
  else {
    const { createOTP } = await import("@better-auth/utils/otp");
    const { base32 } = await import("@better-auth/utils/base32");
    await page.locator("#codigo-mfa").fill(await createOTP(base32.decode(secreto.toUpperCase())).totp());
    await page.getByRole("button", { name: "Activar", exact: true }).click();
  }
  await expect(page.getByRole("heading", { name: /Guarda tus códigos de respaldo/ })).toBeVisible();
  await page.getByLabel("Ya los guardé").check();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: /Ir a la plataforma|Ir a mi centro/ }).click();
  await page.waitForURL((u) => u.pathname !== "/bienvenida");
  return secreto;
}

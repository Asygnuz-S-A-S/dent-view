// Código de verificación de los usuarios demo locales: node scripts/codigo-mfa-local.mjs [admin|admin2|superadmin]
// Solo local: usa el secreto que las pruebas guardan en tests/e2e/.auth (fuera de git).
import fs from "node:fs";
import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";

const rol = process.argv[2] ?? "admin";
const secreto = fs.readFileSync(new URL(`../tests/e2e/.auth/totp-${rol}.txt`, import.meta.url), "utf8").trim().toUpperCase();
console.log(`${await createOTP(base32.decode(secreto)).totp()}  (vence en ${30 - (Math.floor(Date.now() / 1000) % 30)} s)`);

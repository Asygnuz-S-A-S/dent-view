import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { expect, type Browser } from "@playwright/test";
import { PASSWORD } from "./helpers";

/** SQL de prueba contra el Postgres del stack local (datos ficticios). */
export function sql(consulta: string): string {
  return execFileSync("docker", ["exec", "-i", "dent-view-postgres-1", "psql", "-U", "dentview", "-d", "dentview", "-At", "-q"], { input: consulta, encoding: "utf8" }).trim();
}

export type RolQa = "recepcion" | "especialista" | "especialistaOdonto" | "recepcionLab" | "doctor2";
type DefQa = { clave: string; correo: string; rol: string; centro: string; tipo?: string };
const DEF: Record<RolQa, DefQa> = {
  recepcion: { clave: "recepcion", correo: "qa-recepcion@radex.demo", rol: "recepcion", centro: "radex-demo" },
  especialista: { clave: "especialista", correo: "qa-especialista@radex.demo", rol: "especialista", centro: "radex-demo" },
  // Centros QA de otros tipos (se crean si faltan); un admin_tenant exigiría MFA, por eso el laboratorio se prueba con recepción.
  especialistaOdonto: { clave: "esp-odonto", correo: "qa-especialista@odonto.qa", rol: "especialista", centro: "qa-odonto", tipo: "CENTRO_ODONTOLOGICO" },
  recepcionLab: { clave: "rec-lab", correo: "qa-recepcion@lab.qa", rol: "recepcion", centro: "qa-lab", tipo: "LABORATORIO_DENTAL" },
  doctor2: { clave: "doctor2", correo: "qa-doctor2@radex.demo", rol: "doctor_remitente", centro: "radex-demo" },
};
export const correoQa = (r: RolQa) => DEF[r].correo;
const archivo = (r: RolQa) => `tests/e2e/.auth/qa-${DEF[r].clave}.json`;

/** Crea (si falta) el usuario QA con su rol en su centro, con la misma clave demo que el admin (sin MFA: solo lo exige admin). */
export function asegurarUsuario(r: RolQa) {
  const { clave, correo, rol, centro, tipo } = DEF[r];
  sql(`do $$
  declare org text; pw text; uid text := 'qa-user-${clave}';
  begin
    ${tipo ? `insert into "Organization"(id,name,slug) values ('qa-org-${centro}','QA ${centro}','${centro}') on conflict (slug) do nothing;
    select id into org from "Organization" where slug='${centro}';
    insert into "ConfigCentro"("organizationId","tipoCentro") values (org,'${tipo}') on conflict ("organizationId") do nothing;
    if not exists (select 1 from "Sala" where "organizationId"=org) then insert into "Sala"(id,"organizationId",nombre) values ('qa-sala-${centro}',org,'Sala QA'); end if;` : `select id into org from "Organization" where slug='${centro}';`}
    select a.password into pw from "Account" a join "User" u on u.id=a."userId" where u.email='admin@radex.demo' and a."providerId"='credential';
    if not exists (select 1 from "User" where email='${correo}') then
      insert into "User"(id,name,email,"emailVerified","updatedAt") values (uid,'QA ${clave}','${correo}',true,now());
      insert into "Account"(id,"accountId","providerId","userId",password,"updatedAt") values ('qa-acc-${clave}',uid,'credential',uid,pw,now());
      insert into "Member"(id,"organizationId","userId",role) values ('qa-mem-${clave}',org,uid,'${rol}');
    end if;
  end $$;`);
}

/** Ruta del estado de sesión del usuario QA; inicia sesión una vez (y reutiliza la sesión si tiene menos de 20 min). */
export async function sesionQa(browser: Browser, rol: RolQa, baseURL: string): Promise<string> {
  asegurarUsuario(rol);
  const f = archivo(rol);
  if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 20 * 60_000) return f;
  const ctx = await browser.newContext({ baseURL });
  const page = await ctx.newPage();
  for (let intento = 0; intento < 6; intento++) {
    await page.goto("/ingresar");
    await page.getByLabel("Correo").fill(correoQa(rol));
    await page.getByLabel("Contraseña").fill(PASSWORD);
    const resp = page.waitForResponse((r) => r.url().includes("/api/auth/sign-in/email"));
    await page.getByRole("button", { name: "Ingresar" }).click();
    const status = (await resp).status();
    if (status === 429) { await new Promise((r) => setTimeout(r, 30_000)); continue; }
    expect(status).toBe(200);
    await page.waitForURL((u) => !u.pathname.startsWith("/ingresar"));
    await ctx.storageState({ path: f });
    await ctx.close();
    return f;
  }
  throw new Error(`Login ${rol}: 429 persistente`);
}

/** Enlace de entrega de resultados válido (token conocido) sobre un informe existente: página pública con token válido. Devuelve la ruta y cómo borrarlo. */
export function enlaceResultadosValido(informeId: string): { ruta: string; limpiar: () => void } {
  const id = `qa-enl-${Date.now()}`;
  const token = `qa-token-${id}`;
  const th = createHash("sha256").update(token).digest("hex");
  sql(`insert into "EnlaceEntrega"(id,"organizationId","pacienteId","informeId","destinatarioTipo","destinatarioNombre","destinatarioCorreo","tokenHash","codigoHash","venceEn") select '${id}',"organizationId","pacienteId",id,'PACIENTE','QA Paciente','qa@ejemplo.invalid','${th}','qa-ch-${id}',now()+interval '1 day' from "Informe" where id='${informeId}'`);
  return { ruta: `/resultados/${token}`, limpiar: () => { sql(`delete from "EnlaceEntrega" where id='${id}'`); } };
}

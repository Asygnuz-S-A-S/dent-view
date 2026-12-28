import { adminClient, organizationClient, twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { ac, roles } from "./permisos";

export const authClient = createAuthClient({
  plugins: [organizationClient({ ac, roles }), adminClient(), twoFactorClient()],
});

/** El cliente lanza una excepción si falla la red: `.catch(sinRed)` la vuelve un error normal para mostrarlo en el formulario. */
export const SIN_RED = "SIN_RED";
export const sinRed = () => ({ data: null, error: { code: SIN_RED, status: 0 } });

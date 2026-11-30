import { describe, expect, it } from "vitest";
import { ALFABETO_CLAVE, generarClaveTemporal, LARGO_CLAVE } from "./clave-temporal";
import {
  bloqueadoPorSuspension, enmascararCorreo,
  motivoNoQuitarAdminCentro, motivoNoQuitarSuperadmin, motivoNoSobreSi, slugify,
} from "./plataforma";

describe("slugify", () => {
  it("quita tildes, símbolos y bordes", () => {
    expect(slugify("  Radiología Ñandú & Cía. ")).toBe("radiologia-nandu-cia");
  });
  it("limita la longitud", () => {
    expect(slugify("a".repeat(100))).toHaveLength(48);
  });
});

describe("generarClaveTemporal", () => {
  it("tiene el largo y el alfabeto esperados, sin caracteres ambiguos", () => {
    for (let i = 0; i < 200; i++) {
      const c = generarClaveTemporal();
      expect(c).toHaveLength(LARGO_CLAVE);
      expect([...c].every((x) => ALFABETO_CLAVE.includes(x))).toBe(true);
      expect(c).not.toMatch(/[0OIl1]/);
    }
  });
  it("no se repite", () => {
    expect(new Set(Array.from({ length: 50 }, generarClaveTemporal)).size).toBe(50);
  });
});

describe("enmascararCorreo", () => {
  it("deja solo la inicial y el dominio", () => {
    expect(enmascararCorreo("maria.perez@centro.co")).toBe("m***@centro.co");
  });
});

describe("guardas de superadmin", () => {
  it("no permite quitarse a sí mismo", () => {
    expect(motivoNoQuitarSuperadmin({ actorId: "a", objetivoId: "a", totalSuperadmins: 3 })).toMatch(/propio/);
  });
  it("no permite dejar 0 superadmins", () => {
    expect(motivoNoQuitarSuperadmin({ actorId: "a", objetivoId: "b", totalSuperadmins: 1 })).toMatch(/sin superadmins/);
  });
  it("permite quitar a otro si quedan más", () => {
    expect(motivoNoQuitarSuperadmin({ actorId: "a", objetivoId: "b", totalSuperadmins: 2 })).toBeNull();
  });
  it("las acciones de acceso no se hacen sobre uno mismo", () => {
    expect(motivoNoSobreSi("a", "a")).not.toBeNull();
    expect(motivoNoSobreSi("a", "b")).toBeNull();
  });
});

describe("guarda del último admin del centro", () => {
  it("bloquea quitar o degradar al único admin_tenant", () => {
    expect(motivoNoQuitarAdminCentro({ rolActual: "admin_tenant", rolNuevo: null, totalAdmins: 1 })).not.toBeNull();
    expect(motivoNoQuitarAdminCentro({ rolActual: "admin_tenant", rolNuevo: "recepcion", totalAdmins: 1 })).not.toBeNull();
  });
  it("permite si hay otro admin, si el rol se conserva o si no era admin", () => {
    expect(motivoNoQuitarAdminCentro({ rolActual: "admin_tenant", rolNuevo: null, totalAdmins: 2 })).toBeNull();
    expect(motivoNoQuitarAdminCentro({ rolActual: "admin_tenant", rolNuevo: "admin_tenant", totalAdmins: 1 })).toBeNull();
    expect(motivoNoQuitarAdminCentro({ rolActual: "recepcion", rolNuevo: null, totalAdmins: 1 })).toBeNull();
  });
});

describe("bloqueadoPorSuspension", () => {
  const fecha = new Date();
  it("bloquea a un miembro normal de un centro suspendido", () => {
    expect(bloqueadoPorSuspension({ suspendidoEn: fecha, superadmin: false, suplantado: false })).toBe(true);
  });
  it("no bloquea al superadmin ni a su suplantación", () => {
    expect(bloqueadoPorSuspension({ suspendidoEn: fecha, superadmin: true, suplantado: false })).toBe(false);
    expect(bloqueadoPorSuspension({ suspendidoEn: fecha, superadmin: false, suplantado: true })).toBe(false);
  });
  it("no bloquea un centro activo", () => {
    expect(bloqueadoPorSuspension({ suspendidoEn: null, superadmin: false, suplantado: false })).toBe(false);
  });
});

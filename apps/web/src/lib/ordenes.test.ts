import { describe, expect, it } from "vitest";
import { conReintentoNumero, ESTADOS_ORDEN, numeroOrden, filtroPorAgendar, siguienteEstado, siguientePaso, transicionValida, type DatosPaso } from "./ordenes";

describe("transicionValida", () => {
  it("permite el avance siguiente y tomar sin cita", () => {
    expect(transicionValida("SOLICITADA", "AGENDADA")).toBe(true);
    expect(transicionValida("SOLICITADA", "TOMADA")).toBe(true);
    expect(transicionValida("SOLICITADA", "INFORMADA")).toBe(false);
    expect(transicionValida("CANCELADA", "TOMADA")).toBe(false);
    expect(transicionValida("INFORMADA", "ENTREGADA")).toBe(true);
    expect(transicionValida("TOMADA", "AGENDADA")).toBe(false);
  });
  it("cancela solo antes de informar", () => {
    expect(transicionValida("AGENDADA", "CANCELADA")).toBe(true);
    expect(transicionValida("INFORMADA", "CANCELADA")).toBe(false);
    expect(transicionValida("CANCELADA", "SOLICITADA")).toBe(false);
  });
  it("siguienteEstado", () => {
    expect(siguienteEstado("TOMADA")).toBe("INFORMADA");
    expect(siguienteEstado("ENTREGADA")).toBeNull();
  });
});

describe("numeroOrden", () => {
  it("rellena a 4 dígitos", () => expect(numeroOrden(7)).toBe("#0007"));
});

describe("conReintentoNumero", () => {
  const choque = Object.assign(new Error("unique"), { code: "P2002" });
  it("reintenta ante P2002", async () => {
    let n = 0;
    const r = await conReintentoNumero(async () => {
      if (++n < 3) throw choque;
      return n;
    });
    expect(r).toBe(3);
  });
  it("se rinde tras los intentos y no reintenta otros errores", async () => {
    let n = 0;
    await expect(conReintentoNumero(async () => { n++; throw choque; }, 2)).rejects.toBe(choque);
    expect(n).toBe(2);
    n = 0;
    await expect(conReintentoNumero(async () => { n++; throw new Error("x"); })).rejects.toThrow("x");
    expect(n).toBe(1);
  });
});

describe("numeroDeBusqueda", () => {
  it("acepta números de orden y rechaza cédulas que no caben en el INT", async () => {
    const { numeroDeBusqueda } = await import("./ordenes");
    expect(numeroDeBusqueda("#0028")).toBe(28);
    expect(numeroDeBusqueda("28")).toBe(28);
    expect(numeroDeBusqueda("5182236143")).toBeNull(); // cédula de 10 dígitos mayor que el INT máximo (2.147.483.647)
    expect(numeroDeBusqueda("abc")).toBeNull();
    expect(numeroDeBusqueda("0")).toBeNull();
  });
});

describe("siguientePaso", () => {
  const ROLES = ["admin_tenant", "recepcion", "especialista", "doctor_remitente"] as const;
  const base: Omit<DatosPaso, "estado" | "rol"> = { tipoCentro: "CENTRO_RADIOLOGICO", cita: "ninguna", informe: "ninguno", entrega: "DIGITAL", tieneEnlace: false, facturada: false };
  const el = { el: "3 ene, 9:00" };
  // Una celda por rol (admin, recepción, especialista, remitente): acción, texto de espera o null.
  type Celdas = [string | null, string | null, string | null, string | null];
  const agendar: Celdas = ["agendar", "agendar", "Falta agendar", null];
  const cita: Celdas = ["Cita el 3 ene, 9:00", "Cita el 3 ene, 9:00", "Cita el 3 ene, 9:00", null];
  const marcar: Celdas = ["marcar", "marcar", "marcar", null];
  const tabla: [string, Partial<DatosPaso> & Pick<DatosPaso, "estado">, Celdas][] = [
    ["solicitada", { estado: "SOLICITADA" }, agendar],
    ["agendada sin cita activa", { estado: "AGENDADA" }, agendar],
    ["agendada con cita futura", { estado: "AGENDADA", cita: el }, cita],
    ["agendada con cita hoy o pasada", { estado: "AGENDADA", cita: "hoy" }, marcar],
    ["tomada sin informe", { estado: "TOMADA" }, ["redactar", "Falta el informe", "redactar", null]],
    ["tomada con borrador", { estado: "TOMADA", informe: "borrador" }, ["continuar", "Falta el informe", "continuar", null]],
    ["tomada en corrección", { estado: "TOMADA", informe: "correccion" }, ["continuar", "Informe en corrección", "continuar", null]],
    ["tomada con informe emitido", { estado: "TOMADA", informe: "emitido" }, ["marcar", "marcar", "marcar", "ver"]],
    ["informada digital sin enlace", { estado: "INFORMADA", informe: "emitido" }, ["entregar", "entregar", "ver", "ver"]],
    ["informada digital con enlace", { estado: "INFORMADA", informe: "emitido", tieneEnlace: true }, ["marcar", "marcar", "ver", "ver"]],
    ["informada impresa", { estado: "INFORMADA", informe: "emitido", entrega: "IMPRESA" }, ["marcar", "marcar", "ver", "ver"]],
    ["informada con borrador", { estado: "INFORMADA", informe: "borrador" }, ["continuar", "Informe en borrador", "continuar", null]],
    ["informada en corrección", { estado: "INFORMADA", informe: "correccion" }, ["continuar", "Informe en corrección", "continuar", "ver"]],
    ["informada sin informe", { estado: "INFORMADA" }, ["marcar", "marcar", "redactar", null]],
    ["entregada sin cobrar", { estado: "ENTREGADA", informe: "emitido" }, ["cobrar", "cobrar", "ver", "ver"]],
    ["entregada cobrada", { estado: "ENTREGADA", informe: "emitido", facturada: true }, [null, null, "ver", "ver"]],
    ["entregada sin informe", { estado: "ENTREGADA", facturada: true }, [null, null, null, null]],
    ["cancelada", { estado: "CANCELADA", informe: "emitido", cita: "hoy" }, [null, null, null, null]],
    ["laboratorio solicitada", { estado: "SOLICITADA", tipoCentro: "LABORATORIO_DENTAL" }, marcar],
    ["laboratorio agendada", { estado: "AGENDADA", tipoCentro: "LABORATORIO_DENTAL" }, marcar],
    ["laboratorio tomada", { estado: "TOMADA", tipoCentro: "LABORATORIO_DENTAL" }, marcar],
    ["laboratorio informada", { estado: "INFORMADA", tipoCentro: "LABORATORIO_DENTAL" }, marcar],
    ["laboratorio entregada", { estado: "ENTREGADA", tipoCentro: "LABORATORIO_DENTAL" }, ["cobrar", "cobrar", null, null]],
    ["laboratorio cancelada", { estado: "CANCELADA", tipoCentro: "LABORATORIO_DENTAL" }, [null, null, null, null]],
  ];
  it.each(tabla)("%s", (_, datos, celdas) => {
    expect(ROLES.map((rol) => { const p = siguientePaso({ ...base, ...datos, rol }); return p.accion ?? p.espera; })).toEqual(celdas);
  });

  it("cobro secundario: solo gestión, sin cuenta, sin cancelar y sin repetir la principal", () => {
    for (const estado of ESTADOS_ORDEN) {
      for (const rol of ROLES) {
        const p = siguientePaso({ ...base, estado, rol });
        expect(p.cobro).toBe((rol === "admin_tenant" || rol === "recepcion") && estado !== "CANCELADA" && p.accion !== "cobrar");
        expect(siguientePaso({ ...base, estado, rol, facturada: true }).cobro).toBe(false);
      }
    }
  });

  it("transición manual: la siguiente, salvo remitente o cita futura", () => {
    for (const estado of ESTADOS_ORDEN) {
      expect(siguientePaso({ ...base, estado, rol: "admin_tenant" }).transicion).toBe(estado === "SOLICITADA" ? "TOMADA" : siguienteEstado(estado));
      expect(siguientePaso({ ...base, estado, rol: "doctor_remitente" }).transicion).toBeNull();
    }
    expect(siguientePaso({ ...base, estado: "SOLICITADA", rol: "admin_tenant", tipoCentro: "LABORATORIO_DENTAL" }).transicion).toBe("AGENDADA");
    expect(siguientePaso({ ...base, estado: "AGENDADA", cita: el, rol: "admin_tenant" }).transicion).toBeNull();
    expect(siguientePaso({ ...base, estado: "AGENDADA", cita: el, rol: "admin_tenant", tipoCentro: "LABORATORIO_DENTAL" }).transicion).toBe("TOMADA");
  });
});

describe("filtroPorAgendar", () => {
  it("solicitadas y agendadas sin cita viva, siempre del centro", () => {
    expect(filtroPorAgendar("org1")).toEqual({
      organizationId: "org1",
      OR: [{ estado: "SOLICITADA" }, { estado: "AGENDADA", citas: { none: { estado: { notIn: ["CANCELADA", "NO_ASISTIO"] } } } }],
    });
  });
});

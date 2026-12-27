import { describe, expect, it } from "vitest";
import { accionesPerfil, filtrarPorTexto, itemsVisibles, menuPerfil, NAV, puedeAbrir, rutaDe } from "./menu-perfil";
import { moduloDeRuta, moduloHabilitado, TIPOS_CENTRO, type Modulo, type TipoCentro } from "./tipo-centro";

const ROLES = ["admin_tenant", "recepcion", "especialista", "doctor_remitente"];
const TIPOS: (TipoCentro | null)[] = [...TIPOS_CENTRO, null];
const hrefs = (xs: { href: string }[]) => xs.map((i) => i.href);
const modulos = (xs: { href: string }[]) => hrefs(xs).map((h) => moduloDeRuta(h));

describe("Cumplimiento en el menú", () => {
  it("solo el admin lo ve, en todos los tipos", () => {
    for (const t of TIPOS_CENTRO) {
      expect(hrefs(itemsVisibles("admin_tenant", t))).toContain("/cumplimiento");
      for (const r of ["recepcion", "especialista", "doctor_remitente"]) expect(hrefs(itemsVisibles(r, t))).not.toContain("/cumplimiento");
    }
  });
  it("la ruta pertenece al módulo cumplimiento, habilitado en los 5 tipos", () => {
    expect(moduloDeRuta("/cumplimiento")).toBe("cumplimiento");
    for (const t of TIPOS_CENTRO) expect(moduloHabilitado(t, "cumplimiento")).toBe(true);
  });
});

describe("menuPerfil: matriz rol x tipo de centro", () => {
  for (const r of ROLES) for (const t of TIPOS) {
    it(`${r} / ${t ?? "sin tipo"}: principales + Más = filtro original, sin duplicados, máx. 7`, () => {
      const { principales, mas } = menuPerfil(r, t);
      const original = NAV.flatMap((g) => g.items).filter((i) => i.roles.includes(r) && (!t || moduloHabilitado(t, moduloDeRuta(i.href) as Modulo)));
      expect(hrefs(itemsVisibles(r, t))).toEqual(hrefs(original));
      expect([...hrefs(principales), ...hrefs(mas)].sort()).toEqual(hrefs(original).sort());
      expect(new Set([...hrefs(principales), ...hrefs(mas)]).size).toBe(original.length);
      expect(principales.length).toBeLessThanOrEqual(7);
    });
  }

  it("especialista odontológico: Agenda y Pacientes entre los 3 primeros", () => {
    const p = hrefs(menuPerfil("especialista", "CENTRO_ODONTOLOGICO").principales);
    expect(p.slice(0, 4)).toEqual(["/inicio", "/agenda", "/pacientes", "/planes"]);
  });

  it("especialista radiológico: con CRM; sin planes, valoraciones ni laboratorio ni en Más", () => {
    const { principales, mas } = menuPerfil("especialista", "CENTRO_RADIOLOGICO");
    const m = modulos([...principales, ...mas]);
    for (const x of ["planes", "valoraciones", "laboratorio"]) expect(m).not.toContain(x);
    expect(m).toContain("crm");
  });

  it("laboratorio dental: sin agenda, estudios, informes, planes ni cargar; laboratorio es principal", () => {
    for (const r of ROLES) {
      const { principales, mas } = menuPerfil(r, "LABORATORIO_DENTAL");
      const m = modulos([...principales, ...mas]);
      for (const x of ["agenda", "estudios", "informes", "planes", "cargar"]) expect(m).not.toContain(x);
      if (r !== "doctor_remitente") expect(hrefs(principales)).toContain("/laboratorio");
    }
  });

  it("remitente: Más vacío", () => {
    for (const t of TIPOS) expect(menuPerfil("doctor_remitente", t).mas).toEqual([]);
  });

  it("recepción conserva Cargar estudios entre los principales (radiológico)", () => {
    expect(hrefs(menuPerfil("recepcion", "CENTRO_RADIOLOGICO").principales)).toContain("/cargar");
  });
});

describe("puedeAbrir", () => {
  it("solo rutas del menú del rol y tipo; /perfil siempre", () => {
    expect(puedeAbrir("especialista", "CENTRO_RADIOLOGICO", "/seguimiento-doctores")).toBe(false);
    expect(puedeAbrir("especialista", "CENTRO_RADIOLOGICO", "/perfil")).toBe(true);
    expect(puedeAbrir("admin_tenant", "LABORATORIO_DENTAL", "/agenda")).toBe(false);
    expect(puedeAbrir("admin_tenant", "CENTRO_ODONTOLOGICO", "/agenda")).toBe(true);
  });
});

describe("accionesPerfil", () => {
  const ids = (r: string, t: TipoCentro | null) => accionesPerfil(r, t).map((a) => a.id);
  it("admin y recepción: paciente, cita y orden", () => {
    expect(ids("admin_tenant", "CENTRO_RADIOLOGICO")).toEqual(["paciente", "cita", "orden"]);
    expect(ids("recepcion", "CENTRO_RADIOLOGICO")).toEqual(["paciente", "cita", "orden"]);
  });
  it("especialista solo agenda; remitente solo orden", () => {
    expect(ids("especialista", "CENTRO_RADIOLOGICO")).toEqual(["cita"]);
    expect(ids("doctor_remitente", "CENTRO_RADIOLOGICO")).toEqual(["orden"]);
  });
  it("laboratorio dental: sin cita (agenda deshabilitada)", () => {
    expect(ids("recepcion", "LABORATORIO_DENTAL")).not.toContain("cita");
  });
  it("rol desconocido: ninguna", () => expect(ids("otro", null)).toEqual([]));
  it("toda acción apunta a una ruta que el rol puede abrir", () => {
    const ruta = { paciente: "/pacientes", cita: "/agenda", orden: "/ordenes" } as const;
    for (const r of ROLES) for (const t of TIPOS) for (const a of accionesPerfil(r, t)) expect(puedeAbrir(r, t, ruta[a.id])).toBe(true);
  });
});

describe("filtrarPorTexto", () => {
  const items = [{ label: "Agenda" }, { label: "Facturación" }];
  it("ignora mayúsculas y tildes", () => {
    expect(filtrarPorTexto(items, "agen")).toEqual([{ label: "Agenda" }]);
    expect(filtrarPorTexto(items, "facturacion")).toEqual([{ label: "Facturación" }]);
  });
  it("un documento no coincide con nada; vacío devuelve todo", () => {
    expect(filtrarPorTexto(items, "1234567890")).toEqual([]);
    expect(filtrarPorTexto(items, " ")).toEqual(items);
  });
});

describe("rutaDe (ruta del encabezado)", () => {
  it("página de sección: grupo y etiqueta, exacta", () => {
    expect(rutaDe("/pacientes", null)).toEqual({ grupo: "Gestión", href: "/pacientes", label: "Pacientes", exacta: true });
  });
  it("subruta: conserva la sección y no es exacta", () => {
    expect(rutaDe("/pacientes/abc", null)).toMatchObject({ href: "/pacientes", exacta: false });
  });
  it("gana el href más largo y no confunde prefijos parciales", () => {
    expect(rutaDe("/convenios/beneficios", null)).toMatchObject({ href: "/convenios/beneficios", exacta: true });
    expect(rutaDe("/seguimiento-doctores", null)?.href).toBe("/seguimiento-doctores");
  });
  it("fuera del menú y rutas desconocidas", () => {
    expect(rutaDe("/perfil", null)).toMatchObject({ grupo: "Cuenta", label: "Mi perfil" });
    expect(rutaDe("/plataforma/x", null)).toMatchObject({ label: "Plataforma", exacta: false });
    expect(rutaDe("/nada", null)).toBeNull();
  });
});

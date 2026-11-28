// Tablero de cumplimiento: función pura que deriva el estado de cada obligación legal a partir de lo que el centro ya configuró.
// Regla de redacción: nunca se afirma "cumple" sobre algo que la app no puede comprobar (RDA, MUV, CUV quedan pendientes del prestador).
import { diaBogota } from "./inicio";
import type { TipoCentro } from "./tipo-centro";

export type TipoObligacion = "LICENCIA_RAYOS_X" | "HABILITACION_REPS" | "DOSIMETRIA" | "CONTROL_CALIDAD";
export type EstadoCumplimiento = "AL_DIA" | "POR_VENCER" | "VENCIDO" | "FALTA_CONFIGURAR" | "NO_APLICA";
export type GrupoCumplimiento = "Facturación y reportes" | "Habilitación y rayos X" | "Historia clínica y datos";

export const ETIQUETA_ESTADO: Record<EstadoCumplimiento, string> = {
  AL_DIA: "Al día", POR_VENCER: "Por vencer", VENCIDO: "Vencida", FALTA_CONFIGURAR: "Pendiente", NO_APLICA: "No aplica",
};
export const DIAS_AVISO = 90;
export const TIPOS_OBLIGACION: readonly TipoObligacion[] = ["HABILITACION_REPS", "LICENCIA_RAYOS_X", "DOSIMETRIA", "CONTROL_CALIDAD"];
export const ETIQUETA_OBLIGACION: Record<TipoObligacion, string> = {
  LICENCIA_RAYOS_X: "Licencia de rayos X", HABILITACION_REPS: "Habilitación (REPS)", DOSIMETRIA: "Dosimetría personal", CONTROL_CALIDAD: "Control de calidad",
};
export const ES_RAYOS_X = (t: TipoObligacion) => t !== "HABILITACION_REPS";

// Todas las normas en un solo lugar para que se revisen juntas.
export const NORMA = {
  RIPS: "Res. 948 de 2026", MUV: "Res. 948 de 2026", FEV: "Res. 948 de 2026", RDA: "Res. 1888 de 2025",
  LICENCIA_RAYOS_X: "Res. 482 de 2018 y Res. 1811 de 2025", DOSIMETRIA: "Res. 482 de 2018", CONTROL_CALIDAD: "Res. 482 de 2018",
  HABILITACION_REPS: "Res. 3100 de 2019", HISTORIA: "Res. 1995 de 1999 (conservación 15 años)", DATOS: "Ley 1581 de 2012",
} as const;

export type ObligacionDato = {
  id: string; tipo: TipoObligacion; numero: string; entidad: string | null; categoria: string | null;
  fechaExpedicion: Date | null; fechaVencimiento: Date; notas: string | null;
};

export type EntradaCumplimiento = {
  tipoCentro: TipoCentro;
  facturacion: { generaRips: boolean; emiteFev: boolean; codigoPrestador: string | null } | null;
  conexionesFe: { proveedor: string; modo: "SANDBOX" | "PRODUCCION"; activa: boolean }[];
  obligaciones: ObligacionDato[];
  solicitudesAbiertas: { venceEn: Date }[];
  ahora: Date;
};

export type FilaCumplimiento = {
  clave: string; grupo: GrupoCumplimiento; titulo: string; norma: string; estado: EstadoCumplimiento; motivo: string;
  haceLaApp?: string; falta?: string; href?: string;
  /** Tipo a registrar con el Sheet cuando la fila está pendiente por falta de registro. */
  registrar?: TipoObligacion;
  dias?: number; fecha?: Date; obligacion?: ObligacionDato;
};

const DIA = 86_400_000;
/** Días enteros de calendario (Bogotá) hasta la fecha de vencimiento (`@db.Date`, medianoche UTC). Negativo si ya venció. */
export const diasParaVencer = (vence: Date, ahora: Date) =>
  Math.round((Date.parse(vence.toISOString().slice(0, 10)) - Date.parse(diaBogota(ahora))) / DIA);

const plural = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;
export function estadoPorFecha(dias: number): { estado: EstadoCumplimiento; motivo: string } {
  if (dias < 0) return { estado: "VENCIDO", motivo: `Venció hace ${plural(-dias)}`};
  const motivo = dias === 0 ? "Vence hoy" : `Vence en ${plural(dias)}`;
  if (dias <= DIAS_AVISO) return { estado: "POR_VENCER", motivo };
  return { estado: "AL_DIA", motivo };
}

const HREF_FACT = "/integraciones/facturacion";

function filasFacturacion(e: EntradaCumplimiento): FilaCumplimiento[] {
  const g: GrupoCumplimiento = "Facturación y reportes";
  const f = e.facturacion;
  const rips: FilaCumplimiento = !f?.generaRips || !f.codigoPrestador?.trim()
    ? { clave: "rips", grupo: g, titulo: "RIPS", norma: NORMA.RIPS, estado: "FALTA_CONFIGURAR", href: HREF_FACT,
        motivo: !f?.generaRips ? "La generación de RIPS está desactivada" : "Falta el código del prestador (REPS)",
        falta: "Activa RIPS y registra el código del prestador." }
    : { clave: "rips", grupo: g, titulo: "RIPS", norma: NORMA.RIPS, estado: "AL_DIA", motivo: "La app genera el RIPS en JSON", haceLaApp: "Genera el archivo RIPS con el código de tu prestador." };
  const muv: FilaCumplimiento = {
    clave: "muv", grupo: g, titulo: "Validación en el MUV (CUV)", norma: NORMA.MUV, estado: "FALTA_CONFIGURAR", href: HREF_FACT,
    motivo: "Pendiente: falta la conexión con el MUV y las credenciales del prestador",
    haceLaApp: "Prepara el RIPS para enviarlo.", falta: "El envío al MUV y el CUV dependen de las credenciales del prestador.",
  };
  const real = e.conexionesFe.some((c) => c.activa && c.modo === "PRODUCCION" && c.proveedor !== "SIMULADO");
  const hayPrueba = e.conexionesFe.some((c) => c.activa);
  const fev: FilaCumplimiento = !f?.emiteFev
    ? { clave: "fev", grupo: g, titulo: "Factura electrónica (FEV)", norma: NORMA.FEV, estado: "FALTA_CONFIGURAR", href: HREF_FACT, motivo: "La emisión de factura electrónica está desactivada", falta: "Activa la emisión y conecta un proveedor." }
    : real
      ? { clave: "fev", grupo: g, titulo: "Factura electrónica (FEV)", norma: NORMA.FEV, estado: "AL_DIA", motivo: "Proveedor conectado en producción", haceLaApp: "Emite facturas por tu proveedor tecnológico." }
      : { clave: "fev", grupo: g, titulo: "Factura electrónica (FEV)", norma: NORMA.FEV, estado: "FALTA_CONFIGURAR", href: HREF_FACT,
          motivo: hayPrueba ? "El proveedor está solo en pruebas" : "Falta conectar el proveedor", falta: "Conecta un proveedor real en modo producción." };
  const rda: FilaCumplimiento = {
    clave: "rda", grupo: g, titulo: "RDA / IHCE", norma: NORMA.RDA, estado: "FALTA_CONFIGURAR", href: "/integraciones/conectores",
    motivo: "Exportable y validado localmente; envío desactivado por falta de credenciales", haceLaApp: "Exporta el RDA de cada evolución firmada en FHIR R4 y lo valida localmente.", falta: "Se completa cuando el prestador entregue sus credenciales.",
  };
  return [rips, muv, fev, rda];
}

const HABILITACION: readonly TipoObligacion[] = ["HABILITACION_REPS", "LICENCIA_RAYOS_X", "DOSIMETRIA", "CONTROL_CALIDAD"];

function filasObligaciones(e: EntradaCumplimiento): FilaCumplimiento[] {
  const g: GrupoCumplimiento = "Habilitación y rayos X";
  return HABILITACION.flatMap((tipo): FilaCumplimiento[] => {
    const base = { grupo: g, norma: NORMA[tipo] };
    if (ES_RAYOS_X(tipo) && e.tipoCentro === "LABORATORIO_DENTAL") {
      return [{ ...base, clave: tipo, titulo: ETIQUETA_OBLIGACION[tipo], estado: "NO_APLICA", motivo: "Un laboratorio dental no opera equipos de rayos X" }];
    }
    const registros = e.obligaciones.filter((o) => o.tipo === tipo);
    if (!registros.length) {
      return [{ ...base, clave: tipo, titulo: ETIQUETA_OBLIGACION[tipo], estado: "FALTA_CONFIGURAR", registrar: tipo, motivo: "Sin registrar", falta: "Registra el número y la fecha de vencimiento." }];
    }
    return registros.map((o) => {
      const dias = diasParaVencer(o.fechaVencimiento, e.ahora);
      const { estado, motivo } = estadoPorFecha(dias);
      const cat = o.categoria ? ` · categoría ${o.categoria}` : "";
      return { ...base, clave: `${tipo}:${o.id}`, titulo: `${ETIQUETA_OBLIGACION[tipo]} ${o.numero}${cat}`, estado, motivo, dias, fecha: o.fechaVencimiento, obligacion: o,
        haceLaApp: "Te avisa en tu inicio desde 90 días antes del vencimiento.", ...(estado === "AL_DIA" ? {} : { falta: "Renueva y actualiza la fecha de vencimiento." }) };
    });
  });
}

function filasHistoriaYDatos(e: EntradaCumplimiento): FilaCumplimiento[] {
  const g: GrupoCumplimiento = "Historia clínica y datos";
  const hc: FilaCumplimiento = {
    clave: "historia", grupo: g, titulo: "Historia clínica", norma: NORMA.HISTORIA, estado: "AL_DIA",
    motivo: "La app protege las evoluciones; registrar cada apertura de estudio en el visor es una mejora en curso de la app",
    haceLaApp: "Firma las evoluciones, guarda su huella (hash), no permite modificarlas y mantiene una bitácora que no se edita ni se borra.",
  };
  const vencidas = e.solicitudesAbiertas.filter((s) => s.venceEn < e.ahora).length;
  const proxima = e.solicitudesAbiertas.filter((s) => s.venceEn >= e.ahora).sort((a, b) => +a.venceEn - +b.venceEn)[0];
  const base = { clave: "datos", grupo: g, titulo: "Datos personales", norma: NORMA.DATOS, href: "/proteccion-datos",
    haceLaApp: "Registra autorizaciones y solicitudes de los titulares con su plazo de respuesta." };
  const datos: FilaCumplimiento = vencidas
    ? { ...base, estado: "VENCIDO", motivo: `${vencidas === 1 ? "1 solicitud" : `${vencidas} solicitudes`} de titulares con plazo vencido`, falta: "Responde las solicitudes vencidas." }
    : proxima
      ? { ...base, estado: "POR_VENCER", motivo: `${e.solicitudesAbiertas.length === 1 ? "1 solicitud abierta" : `${e.solicitudesAbiertas.length} solicitudes abiertas`}; la más próxima vence en ${plural(diasParaVencer(proxima.venceEn, e.ahora))}`, falta: "Responde las solicitudes abiertas a tiempo." }
      : { ...base, estado: "AL_DIA", motivo: "Sin solicitudes de titulares abiertas" };
  return [hc, datos];
}

export function evaluarCumplimiento(e: EntradaCumplimiento): FilaCumplimiento[] {
  return [...filasFacturacion(e), ...filasObligaciones(e), ...filasHistoriaYDatos(e)];
}

/** Obligaciones con fecha por vencer o vencidas (las solicitudes de titulares abiertas no disparan el aviso del inicio). */
export function avisosCumplimiento(items: FilaCumplimiento[]) {
  const con = items.filter((i) => i.obligacion);
  return { vencidas: con.filter((i) => i.estado === "VENCIDO").length, porVencer: con.filter((i) => i.estado === "POR_VENCER").length };
}
export const requiereAviso = (items: FilaCumplimiento[]) => {
  const a = avisosCumplimiento(items);
  return a.vencidas + a.porVencer > 0;
};

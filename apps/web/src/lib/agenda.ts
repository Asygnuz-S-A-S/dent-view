// Lógica pura de agenda. Bogotá es UTC−5 fijo (sin horario de verano).
export const INICIO_DIA_MIN = 7 * 60;
export const FIN_DIA_MIN = 19 * 60;
export const PASO_MIN = 15;
export const DURACIONES = [15, 30, 45, 60] as const;
const OFFSET_MS = 5 * 60 * 60 * 1000;

export const ESTADOS_CITA = ["PROGRAMADA", "CONFIRMADA", "LLEGO", "EN_ATENCION", "ATENDIDA", "NO_ASISTIO", "CANCELADA"] as const;
export type EstadoCita = (typeof ESTADOS_CITA)[number];
export const ETIQUETA_ESTADO_CITA: Record<EstadoCita, string> = {
  PROGRAMADA: "Programada",
  CONFIRMADA: "Confirmada",
  LLEGO: "Llegó",
  EN_ATENCION: "En atención",
  ATENDIDA: "Atendida",
  NO_ASISTIO: "No asistió",
  CANCELADA: "Cancelada",
};
/** Vidrio de color de cada sala (mismas claves que COLORES_SALA). */
export const TONO_SALA: Record<string, string> = {
  teal: "tono tono-aqua", sky: "tono tono-cielo", violet: "tono tono-lila", amber: "tono tono-ambar", rose: "tono tono-rosa", emerald: "tono tono-lima",
};
/** Las citas llevan el color de su sala; las que ya se cerraron se apagan (y el estado siempre va escrito). */
export const claseCita = (estado: string, colorSala: string) =>
  estado === "ATENDIDA" ? "bg-muted text-muted-foreground"
  : estado === "CANCELADA" ? "bg-muted text-muted-foreground line-through"
  : estado === "NO_ASISTIO" ? "bg-danger-soft text-danger-ink"
  : (TONO_SALA[colorSala] ?? "tono tono-aqua");

/** Los 7 días (lunes a domingo) de la semana de `fecha` ("YYYY-MM-DD"). */
export function semanaDe(fecha: string): string[] {
  const d = Date.parse(`${fecha}T00:00:00Z`);
  const lunes = d - ((new Date(d).getUTCDay() + 6) % 7) * 86_400_000;
  return Array.from({ length: 7 }, (_, i) => new Date(lunes + i * 86_400_000).toISOString().slice(0, 10));
}

/** Paleta de salas (valor guardado en Sala.color → punto de color). */
export const COLORES_SALA: Record<string, string> = {
  teal: "bg-teal-500",
  sky: "bg-sky-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  emerald: "bg-emerald-500",
};

export const esFecha = (s: string | undefined | null): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/** "YYYY-MM-DD" de hoy en Bogotá. */
export const hoyBogota = (ahora = new Date()) => new Date(ahora.getTime() - OFFSET_MS).toISOString().slice(0, 10);

/** Fecha local de Bogotá ("YYYY-MM-DD") + minutos desde las 00:00 → instante UTC. */
export function bogotaAUtc(fecha: string, minutos: number) {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + minutos * 60_000 + OFFSET_MS);
}

/** Instante UTC → { fecha, minutos } en hora local de Bogotá. */
export function utcABogota(d: Date) {
  const l = new Date(d.getTime() - OFFSET_MS);
  return { fecha: l.toISOString().slice(0, 10), minutos: l.getUTCHours() * 60 + l.getUTCMinutes() };
}

export const horaTexto = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

type Rango = { inicio: Date; fin: Date };

/** ¿Se cruza `nuevo` con alguna cita activa (no cancelada / no asistió) de la misma sala? Rangos semiabiertos [inicio, fin). */
export function hayCruce(
  existentes: (Rango & { id?: string; salaId: string; estado?: string })[],
  nuevo: Rango & { salaId: string; id?: string },
) {
  return existentes.some(
    (c) =>
      c.salaId === nuevo.salaId &&
      c.id !== nuevo.id &&
      c.estado !== "CANCELADA" &&
      c.estado !== "NO_ASISTIO" &&
      c.inicio < nuevo.fin &&
      nuevo.inicio < c.fin,
  );
}

/** Primera franja (paso de PASO_MIN, desde `desdeMin`) de la sala donde cabe `duracion` sin cruzar otra cita; null si no hay antes del cierre. */
export function primeraFranjaLibre(citas: { salaId: string; inicioMin: number; duracion: number }[], salaId: string, desdeMin: number, duracion = 30): number | null {
  const propias = citas.filter((c) => c.salaId === salaId);
  for (let m = Math.max(INICIO_DIA_MIN, Math.ceil(desdeMin / PASO_MIN) * PASO_MIN); m + duracion <= FIN_DIA_MIN; m += PASO_MIN) {
    if (!propias.some((c) => m < c.inicioMin + c.duracion && c.inicioMin < m + duracion)) return m;
  }
  return null;
}

import { describe, expect, it, vi } from "vitest";

vi.mock("@dent-view/db", () => ({ prisma: {} }));
for (const m of ["acciones-paciente", "foto-paciente", "imagen-estudio", "odontograma"]) vi.doMock(`@/components/pacientes/${m}`, () => ({}));

const { fuentesDeImagen } = await import("./tablero-paciente");
const dia = (d: number) => new Date(Date.UTC(2026, 0, d));
const estudio = (id: string, modalidad: string | null, d: number) => ({ id, studyInstanceUid: "1.2", modalidad, fechaEstudio: dia(d), creadoEn: dia(d), superficieKey: null });

describe("imagen protagonista", () => {
  it("mezcla radiografías y estudios 2D por fecha; ignora PDF y estudios con alguna parte no 2D", () => {
    const r = fuentesDeImagen(
      [{ id: "rx", mime: "image/jpeg", creadoEn: dia(2) }, { id: "pdf", mime: "application/pdf", creadoEn: dia(9) }],
      [estudio("px", "PX/DX", 3), estudio("mixto", "CT/PX", 8), estudio("sin", null, 7)],
    );
    expect(r.map((i) => i.id)).toEqual(["px", "rx"]);
    expect(r[1]!.src).toBe("/api/imagenes/rx?v=web");
  });

  it("con solo CBCT usa el corte central del más reciente, rotulado", () => {
    const [im, ...resto] = fuentesDeImagen([], [estudio("viejo", "CT", 1), estudio("nuevo", "CT", 5)]);
    expect(resto).toEqual([]);
    expect(im).toMatchObject({ id: "nuevo", estudioId: "nuevo", rotulo: "Corte axial central", src: "/api/estudios/nuevo/captura" });
  });

  it("sin fuentes queda vacío", () => expect(fuentesDeImagen([], [])).toEqual([]));
});

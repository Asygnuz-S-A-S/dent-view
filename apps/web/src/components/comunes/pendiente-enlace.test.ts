import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PendienteEnlace } from "./pendiente-enlace";

const estado = vi.hoisted(() => ({ pending: false }));
vi.mock("next/link", () => ({ useLinkStatus: () => estado }));

describe("PendienteEnlace", () => {
  it("en reposo ocupa su hueco sin texto ni icono", () => {
    estado.pending = false;
    const html = renderToStaticMarkup(createElement(PendienteEnlace));
    expect(html).toContain("size-4");
    expect(html).toContain('role="status" class="sr-only"></span>');
    expect(html).not.toContain("<svg");
  });
  it("pendiente: anuncia la carga y muestra el icono con retardo", () => {
    estado.pending = true;
    const html = renderToStaticMarkup(createElement(PendienteEnlace));
    expect(html).toContain("Cargando</span>");
    expect(html).toContain("aparecer_0s_150ms");
  });
});

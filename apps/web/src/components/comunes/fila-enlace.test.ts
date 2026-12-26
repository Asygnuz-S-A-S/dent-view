import { afterEach, describe, expect, it, vi } from "vitest";
import { FilaEnlace } from "./fila-enlace";

// Sin DOM en las pruebas unitarias: se llama al onClick real de la fila con un evento de mentira.
function clic({ dentro = true, control = false, seleccion = "", sinEnlace = false, ...evento }: Record<string, unknown> = {}) {
  const enlace = { href: "http://x/ordenes/1", click: vi.fn() };
  const open = vi.fn();
  vi.stubGlobal("window", { open, getSelection: () => ({ toString: () => seleccion }) });
  const fila = FilaEnlace({ children: null }) as { props: { onClick: (e: unknown) => void; role?: string; tabIndex?: number } };
  fila.props.onClick({
    target: { closest: () => (control ? {} : null) },
    currentTarget: { contains: () => dentro, querySelector: () => (sinEnlace ? null : enlace) },
    defaultPrevented: false, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false,
    ...evento,
  });
  return { click: enlace.click, open, props: fila.props };
}
afterEach(() => vi.unstubAllGlobals());

describe("FilaEnlace", () => {
  it("clic en la fila abre el enlace; la fila no toma role ni tabIndex", () => {
    const r = clic();
    expect(r.click).toHaveBeenCalledOnce();
    expect(r.open).not.toHaveBeenCalled();
    expect(r.props.role).toBeUndefined();
    expect(r.props.tabIndex).toBeUndefined();
  });
  it.each([
    ["portal fuera de la fila", { dentro: false }],
    ["control interactivo", { control: true }],
    ["defaultPrevented", { defaultPrevented: true }],
    ["texto seleccionado", { seleccion: "1020304050" }],
    ["Alt", { altKey: true }],
    ["sin enlace marcado", { sinEnlace: true }],
  ])("no navega: %s", (_, caso) => {
    const r = clic(caso);
    expect(r.click).not.toHaveBeenCalled();
    expect(r.open).not.toHaveBeenCalled();
  });
  it.each(["ctrlKey", "metaKey", "shiftKey"])("%s abre aparte", (tecla) => {
    const r = clic({ [tecla]: true });
    expect(r.open).toHaveBeenCalledWith("http://x/ordenes/1", "_blank", "noopener");
    expect(r.click).not.toHaveBeenCalled();
  });
});

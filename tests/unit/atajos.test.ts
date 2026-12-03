// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { esCampoEditable, mercadoDesdeAtajo } from "@/lib/atajos";

function evento(
  key: string,
  extra: Partial<KeyboardEventInit> = {},
  target: EventTarget | null = document.body,
) {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    defaultPrevented: false,
    ...extra,
    target,
  };
}

describe("mercadoDesdeAtajo", () => {
  it("C lleva a Chile e I a Internacional, en minúscula o mayúscula", () => {
    expect(mercadoDesdeAtajo(evento("c"))).toBe("chile");
    expect(mercadoDesdeAtajo(evento("i"))).toBe("internacional");
    expect(mercadoDesdeAtajo(evento("C"))).toBe("chile");
  });

  it("ignora otras teclas", () => {
    expect(mercadoDesdeAtajo(evento("x"))).toBeNull();
    expect(mercadoDesdeAtajo(evento("Enter"))).toBeNull();
  });

  it("no pisa atajos del navegador ni del sistema", () => {
    expect(mercadoDesdeAtajo(evento("c", { ctrlKey: true }))).toBeNull();
    expect(mercadoDesdeAtajo(evento("i", { metaKey: true }))).toBeNull();
    expect(mercadoDesdeAtajo(evento("c", { altKey: true }))).toBeNull();
    expect(mercadoDesdeAtajo(evento("C", { shiftKey: true }))).toBeNull();
  });

  it("ignora teclas repetidas al mantener presionado", () => {
    expect(mercadoDesdeAtajo(evento("c", { repeat: true }))).toBeNull();
  });

  it("no se activa mientras la persona escribe", () => {
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    expect(mercadoDesdeAtajo(evento("c", {}, input))).toBeNull();
    expect(mercadoDesdeAtajo(evento("i", {}, textarea))).toBeNull();
  });
});

describe("esCampoEditable", () => {
  it("reconoce campos de texto, selects y contenido editable", () => {
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    const hijo = document.createElement("span");
    editable.append(hijo);

    expect(esCampoEditable(document.createElement("input"))).toBe(true);
    expect(esCampoEditable(document.createElement("select"))).toBe(true);
    expect(esCampoEditable(editable)).toBe(true);
    expect(esCampoEditable(hijo)).toBe(true);
  });

  it("no considera editables los botones, enlaces ni el documento", () => {
    expect(esCampoEditable(document.createElement("button"))).toBe(false);
    expect(esCampoEditable(document.createElement("a"))).toBe(false);
    expect(esCampoEditable(document.body)).toBe(false);
    expect(esCampoEditable(null)).toBe(false);
    expect(esCampoEditable(window)).toBe(false);
  });
});

// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { esCampoEditable, seccionDesdeAtajo } from "@/lib/atajos";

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

describe("seccionDesdeAtajo", () => {
  it("C lleva a Chile, I a Estados Unidos y F a Futuros, en minúscula o mayúscula", () => {
    expect(seccionDesdeAtajo(evento("c"))).toBe("chile");
    expect(seccionDesdeAtajo(evento("i"))).toBe("internacional");
    expect(seccionDesdeAtajo(evento("f"))).toBe("futuros");
    expect(seccionDesdeAtajo(evento("m"))).toBe("inversiones");
    expect(seccionDesdeAtajo(evento("C"))).toBe("chile");
  });

  it("ignora otras teclas", () => {
    expect(seccionDesdeAtajo(evento("x"))).toBeNull();
    expect(seccionDesdeAtajo(evento("Enter"))).toBeNull();
  });

  it("no pisa atajos del navegador ni del sistema", () => {
    expect(seccionDesdeAtajo(evento("c", { ctrlKey: true }))).toBeNull();
    expect(seccionDesdeAtajo(evento("i", { metaKey: true }))).toBeNull();
    expect(seccionDesdeAtajo(evento("c", { altKey: true }))).toBeNull();
    expect(seccionDesdeAtajo(evento("C", { shiftKey: true }))).toBeNull();
  });

  it("ignora teclas repetidas al mantener presionado", () => {
    expect(seccionDesdeAtajo(evento("c", { repeat: true }))).toBeNull();
  });

  it("no se activa mientras la persona escribe", () => {
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    expect(seccionDesdeAtajo(evento("c", {}, input))).toBeNull();
    expect(seccionDesdeAtajo(evento("i", {}, textarea))).toBeNull();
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

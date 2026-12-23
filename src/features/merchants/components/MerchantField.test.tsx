import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MerchantField, moveActiveIndex } from "./MerchantField";

const frequent = [
  { key: "hipermaxi", name: "Hipermaxi", uses: 5 },
  { key: "pedidosya", name: "PedidosYa", uses: 3 },
];

function render(value = "", withHistory = true) {
  return renderToStaticMarkup(
    <MerchantField
      id="merchant"
      value={value}
      onChange={() => {}}
      frequent={withHistory ? frequent : []}
      known={withHistory ? frequent : []}
    />,
  );
}

describe("MerchantField", () => {
  it("muestra los frecuentes como chips debajo del campo", () => {
    const html = render();
    expect(html).toContain("Frecuentes");
    expect(html).toContain('aria-label="Comercios frecuentes"');
    expect(html.indexOf('id="merchant"')).toBeLessThan(html.indexOf("Frecuentes"));
    expect(html).toContain("Hipermaxi");
    expect(html).toContain("PedidosYa");
  });

  it("marca el chip del comercio ya escrito, sin importar tildes ni mayúsculas", () => {
    const html = render("  hipermaxí ");
    expect(html).toMatch(/aria-pressed="true"[^>]*>(?:(?!<\/button>).)*Hipermaxi/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>(?:(?!<\/button>).)*PedidosYa/);
  });

  it("sin historial queda como un campo de texto común", () => {
    const html = render("", false);
    expect(html).not.toContain("Frecuentes");
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-expanded="false"');
  });

  it("la lista de sugerencias arranca cerrada", () => {
    const html = render("hip");
    expect(html).toContain('role="listbox"');
    expect(html).toMatch(/role="listbox"[^>]*hidden=""/);
    expect(html).not.toContain('role="option"');
  });
});

describe("moveActiveIndex", () => {
  it("baja y sube dando la vuelta", () => {
    expect(moveActiveIndex(-1, 3, 1)).toBe(0);
    expect(moveActiveIndex(-1, 3, -1)).toBe(2);
    expect(moveActiveIndex(2, 3, 1)).toBe(0);
    expect(moveActiveIndex(0, 3, -1)).toBe(2);
  });

  it("sin opciones no hay ninguna activa", () => {
    expect(moveActiveIndex(0, 0, 1)).toBe(-1);
  });
});

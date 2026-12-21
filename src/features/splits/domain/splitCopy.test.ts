import { describe, expect, it } from "vitest";
import { alsoClaimedLabel, shortName, splitOwedLabel, splitPeopleLabel, splitSubmitLabel } from "./splitCopy";

describe("splitCopy", () => {
  it("usa el primer nombre y deja el @usuario", () => {
    expect(shortName("Ana Rojas")).toBe("Ana");
    expect(shortName("@leo_m")).toBe("@leo_m");
  });

  it("nombra a quienes están en el reparto", () => {
    expect(splitPeopleLabel([])).toBe("");
    expect(splitPeopleLabel(["Ana Rojas"])).toBe("Con Ana");
    expect(splitPeopleLabel(["Ana Rojas", "Leo"])).toBe("Con Ana y Leo");
    expect(splitPeopleLabel(["Ana", "Leo", "Sol", "Tim"])).toBe("Con Ana, Leo y 2 más");
  });

  it("lista quién más pidió un producto, con tú al final", () => {
    expect(alsoClaimedLabel(["Ana"], false)).toBe("También Ana");
    expect(alsoClaimedLabel(["Ana", "Leo"], false)).toBe("También Ana y Leo");
    expect(alsoClaimedLabel([], true)).toBe("También tú");
    expect(alsoClaimedLabel(["Ana", "Leo"], true)).toBe("También Ana, Leo y tú");
  });

  it("dice cuánto te deben en singular o plural", () => {
    expect(splitOwedLabel(["Ana Rojas"], "Bs 80,00")).toBe("Ana te debe Bs 80,00");
    expect(splitOwedLabel(["Ana", "Leo"], "Bs 160,00")).toBe("Te deben Bs 160,00");
    expect(splitSubmitLabel(1, "Bs 80,00")).toBe("Guardar · te debe Bs 80,00");
    expect(splitSubmitLabel(2, "Bs 160,00")).toBe("Guardar · te deben Bs 160,00");
  });
});

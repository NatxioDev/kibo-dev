import { describe, expect, it } from "vitest";
import type { CategoryExpense } from "@/features/dashboard/types";
import { groupTopCategories } from "./topCategories";

function category(name: string, amount: number, percentage: number): CategoryExpense {
  return { categoryId: name, name, icon: "📦", amount, percentage };
}

describe("groupTopCategories", () => {
  const items = [
    category("Comida", 500, 50),
    category("Transporte", 200, 20),
    category("Salud", 150, 15),
    category("Ocio", 100, 10),
    category("Hogar", 50, 5),
  ];

  it("deja las 3 primeras y agrupa el resto", () => {
    const { top, rest } = groupTopCategories(items);
    expect(top.map((item) => item.name)).toEqual(["Comida", "Transporte", "Salud"]);
    expect(rest).toEqual({ count: 2, amount: 150, percentage: 15 });
  });

  it("no agrupa si hay 3 o menos", () => {
    expect(groupTopCategories(items.slice(0, 3)).rest).toBeNull();
    expect(groupTopCategories([]).top).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { ownsAccount } from "@/features/transactions/domain/accountSelection";

const mine = ["11111111-1111-1111-1111-111111111111"];

describe("ownsAccount", () => {
  it("acepta solo cuentas del usuario", () => {
    expect(ownsAccount(mine[0], mine)).toBe(true);
    expect(ownsAccount("22222222-2222-2222-2222-222222222222", mine)).toBe(false);
    expect(ownsAccount(mine[0], [])).toBe(false);
  });
});

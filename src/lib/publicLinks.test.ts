import { describe, expect, it } from "vitest";
import { isPublicLinkPath } from "./publicLinks";

describe("isPublicLinkPath", () => {
  it("matches the guest and claim links", () => {
    expect(isPublicLinkPath("/i/abc")).toBe(true);
    expect(isPublicLinkPath("/m/abc")).toBe(true);
  });

  it("leaves the rest of the app alone", () => {
    expect(isPublicLinkPath("/")).toBe(false);
    expect(isPublicLinkPath("/friends")).toBe(false);
    expect(isPublicLinkPath("/insights")).toBe(false);
    expect(isPublicLinkPath("/i")).toBe(false);
  });
});

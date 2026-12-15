import { describe, expect, it } from "vitest";
import {
  INSTALL_INVITE_SNOOZE_MS,
  isInviteSnoozed,
} from "@/features/install/installInviteStore";

describe("isInviteSnoozed", () => {
  it("muestra la invitación si nunca se cerró", () => {
    expect(isInviteSnoozed(null, 1_000)).toBe(false);
  });

  it("la oculta mientras no pasó el tiempo de espera", () => {
    expect(isInviteSnoozed("1000", 1_000 + INSTALL_INVITE_SNOOZE_MS - 1)).toBe(true);
  });

  it("la vuelve a mostrar cuando pasó el tiempo de espera", () => {
    expect(isInviteSnoozed("1000", 1_000 + INSTALL_INVITE_SNOOZE_MS)).toBe(false);
  });

  it("ignora valores guardados que no son una fecha", () => {
    expect(isInviteSnoozed("abc", 1_000)).toBe(false);
  });
});

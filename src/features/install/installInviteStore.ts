export const INSTALL_INVITE_STORAGE_KEY = "kibo-install-invite-dismissed-at";

/** Después de este tiempo la invitación vuelve a aparecer, por si cambió de idea. */
export const INSTALL_INVITE_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function handleStorage(event: StorageEvent) {
  if (event.key === INSTALL_INVITE_STORAGE_KEY || event.key === null) {
    emit();
  }
}

export function isInviteSnoozed(dismissedAt: string | null, now: number): boolean {
  if (dismissedAt === null) return false;
  const time = Number(dismissedAt);
  if (!Number.isFinite(time)) return false;
  return now - time < INSTALL_INVITE_SNOOZE_MS;
}

export function getInstallInviteDismissed(): boolean {
  try {
    return isInviteSnoozed(
      window.localStorage.getItem(INSTALL_INVITE_STORAGE_KEY),
      Date.now(),
    );
  } catch {
    return false;
  }
}

export function dismissInstallInvite() {
  try {
    window.localStorage.setItem(INSTALL_INVITE_STORAGE_KEY, String(Date.now()));
  } catch {
    // Sin acceso a localStorage (modo privado estricto): se oculta solo en esta pestaña.
  }
  emit();
}

export function subscribeInstallInvite(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener("storage", handleStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

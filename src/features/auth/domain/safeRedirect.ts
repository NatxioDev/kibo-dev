/**
 * Ruta interna permitida después del login. Evita redirecciones abiertas:
 * solo rutas del mismo origen, nunca de vuelta al login ni al callback.
 */
export function safeInternalPath(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  const lowered = value.toLowerCase();
  if (lowered.includes("\\") || lowered.includes("://") || lowered.includes("%5c")) {
    return null;
  }
  const path = value.split("?")[0]?.split("#")[0] ?? "";
  if (path.startsWith("/login") || path.startsWith("/auth/")) return null;
  return value;
}

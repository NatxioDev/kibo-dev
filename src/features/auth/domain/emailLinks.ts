/**
 * Enlaces que viajan en los mails de Supabase. Todos vuelven a /auth/confirm,
 * que abre la sesión y decide a dónde seguir.
 */
export function confirmUrl(
  origin: string,
  options: { next?: string | null; flow?: "recovery" } = {},
): string {
  const url = new URL("/auth/confirm", origin);
  if (options.flow) url.searchParams.set("flow", options.flow);
  if (options.next) url.searchParams.set("next", options.next);
  return url.toString();
}

export function checkEmailPath(email: string, next?: string | null): string {
  const params = new URLSearchParams({ email });
  if (next) params.set("next", next);
  return `/login/check-email?${params.toString()}`;
}

/**
 * Enlaces que viajan en los mails de Supabase. Todos vuelven a /auth/confirm,
 * que abre la sesión y decide a dónde seguir.
 *
 * Las plantillas arman el enlace como `{{ .RedirectTo }}&token_hash=...`, así que
 * esta URL siempre lleva al menos un parámetro (`flow`). Eso hace que el mail
 * vuelva al mismo dominio donde se pidió (prod o un preview) y conserve `next`.
 */
export function confirmUrl(
  origin: string,
  options: { next?: string | null; flow?: "signup" | "recovery" } = {},
): string {
  const url = new URL("/auth/confirm", origin);
  url.searchParams.set("flow", options.flow ?? "signup");
  if (options.next) url.searchParams.set("next", options.next);
  return url.toString();
}

export function checkEmailPath(email: string, next?: string | null): string {
  const params = new URLSearchParams({ email });
  if (next) params.set("next", next);
  return `/login/check-email?${params.toString()}`;
}

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// `/api/cron/` no lleva sesión: Vercel Cron llama con `Authorization: Bearer
// CRON_SECRET` y cada ruta valida ese secreto. Sin esta excepción el proxy la
// redirige a /login y la purga nunca corre (KIBO-174).
export const PUBLIC_PREFIXES = [
  "/privacy",
  "/terms",
  "/opengraph-image",
  "/api/cron/",
  // Link de un invitado sin cuenta (KIBO-182): se abre sin sesión.
  "/i/",
  // Link para marcar lo tuyo en un ticket (KIBO-183): se abre sin sesión.
  "/m/",
];

/**
 * Recuerda, para un usuario, que ya eligió su username. Así el proxy no consulta
 * `profiles` en cada request: corre cerca del usuario y esa consulta a la base
 * tardaba ~0,4 s por navegación. El valor es el `sub` del JWT, de modo que otra
 * cuenta en el mismo dispositivo vuelve a consultar. Solo evita el redirect a
 * /onboarding; los datos siguen protegidos por RLS.
 */
export const ONBOARDED_COOKIE = "kibo-onboarded";
const ONBOARDED_MAX_AGE = 60 * 60 * 24 * 365;

export async function updateSession(request: NextRequest) {
  if (
    PUBLIC_PREFIXES.some((prefix) =>
      request.nextUrl.pathname.startsWith(prefix),
    )
  ) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const pathname = request.nextUrl.pathname;
  const isLoginRoute = pathname.startsWith("/login");
  const isCallbackRoute = pathname.startsWith("/auth/");
  const isOnboardingRoute = pathname.startsWith("/onboarding");

  const redirectTo = (target: string, next?: string) => {
    const url = request.nextUrl.clone();
    url.pathname = target;
    url.search = "";
    if (next) url.searchParams.set("next", next);
    const response = NextResponse.redirect(url);
    supabaseResponse.cookies
      .getAll()
      .forEach((cookie) => response.cookies.set(cookie));
    return response;
  };

  if (isCallbackRoute) {
    return supabaseResponse;
  }

  if (!user) {
    const code = request.nextUrl.searchParams.get("code");
    if (code) {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/callback";
      url.search = `?code=${encodeURIComponent(code)}`;
      // Sin la query original: el `code` ya se consume y no debe volver como destino.
      if (pathname !== "/") url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }

    const next = pathname + request.nextUrl.search;
    return isLoginRoute ? supabaseResponse : redirectTo("/login", next);
  }

  const rememberedOnboarding =
    request.cookies.get(ONBOARDED_COOKIE)?.value === user.sub;
  let hasUsername = rememberedOnboarding;

  if (!hasUsername) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.sub)
      .maybeSingle();

    hasUsername = Boolean(profile?.username);
  }

  if (hasUsername && !rememberedOnboarding) {
    supabaseResponse.cookies.set(ONBOARDED_COOKIE, user.sub, {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: ONBOARDED_MAX_AGE,
    });
  }

  if (!hasUsername && !isOnboardingRoute) {
    return redirectTo("/onboarding", pathname + request.nextUrl.search);
  }

  if (hasUsername && (isLoginRoute || isOnboardingRoute)) {
    return redirectTo("/");
  }

  return supabaseResponse;
}

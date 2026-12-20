import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeInternalPath } from "@/features/auth/domain/safeRedirect";
import { createClient } from "@/lib/supabase/server";

/**
 * Destino de los enlaces de los mails (confirmar cuenta y recuperar contraseña).
 * Acepta las dos formas que manda Supabase:
 * - `token_hash` + `type`, de las plantillas propias (supabase/templates). Sirve
 *   aunque el enlace se abra en otro dispositivo.
 * - `code` (PKCE), de las plantillas por defecto. Solo funciona en el mismo
 *   navegador donde se pidió el mail.
 */
const EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "email",
  "recovery",
  "invite",
  "magiclink",
  "email_change",
]);

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null && EMAIL_OTP_TYPES.has(value as EmailOtpType);
}

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");
  const next = safeInternalPath(searchParams.get("next"));
  const isRecovery = type === "recovery" || searchParams.get("flow") === "recovery";

  let ok = false;

  if (tokenHash && isEmailOtpType(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  if (ok) {
    const destination = isRecovery ? "/auth/new-password" : (next ?? "/");
    return NextResponse.redirect(`${origin}${destination}`);
  }

  if (isRecovery) {
    return NextResponse.redirect(`${origin}/login/forgot?error=expired`);
  }

  const retry = new URL("/login", origin);
  retry.searchParams.set("error", "link");
  if (next) retry.searchParams.set("next", next);
  return NextResponse.redirect(retry);
}

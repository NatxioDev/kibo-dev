import type { AuthError } from "@supabase/supabase-js";

export const EMAIL_NOT_CONFIRMED_MESSAGE =
  "Todavía no confirmaste tu mail. Revisa tu bandeja de entrada o pide otro enlace.";

const FRIENDLY_MESSAGES: Record<string, string> = {
  over_request_rate_limit:
    "Demasiados intentos. Espera un momento e inténtalo de nuevo.",
  provider_disabled: "El inicio de sesión con Google no está disponible.",
  signup_disabled: "El registro no está disponible en este momento.",
  email_provider_disabled:
    "El inicio de sesión con mail no está disponible en este momento.",
  invalid_credentials: "El mail o la contraseña no coinciden.",
  email_not_confirmed: EMAIL_NOT_CONFIRMED_MESSAGE,
  user_already_exists:
    "Ya hay una cuenta con este mail. Inicia sesión o recupera tu contraseña.",
  email_exists:
    "Ya hay una cuenta con este mail. Inicia sesión o recupera tu contraseña.",
  weak_password:
    "Esa contraseña es muy fácil de adivinar. Prueba con una más larga.",
  same_password: "La nueva contraseña tiene que ser distinta de la actual.",
  email_address_invalid: "Ese mail no parece válido.",
  email_address_not_authorized:
    "Todavía no podemos enviar mails a esa dirección. Prueba con Google.",
  over_email_send_rate_limit:
    "Ya te enviamos un mail hace poco. Espera unos minutos y vuelve a intentarlo.",
  captcha_failed:
    "No pudimos comprobar que eres una persona. Inténtalo de nuevo.",
  reauthentication_needed:
    "Por seguridad, cierra sesión, vuelve a entrar y prueba de nuevo.",
  session_not_found: "Tu sesión expiró. Vuelve a iniciar sesión.",
  otp_expired: "El enlace expiró. Pide uno nuevo.",
  webauthn_challenge_expired:
    "La solicitud de Passkey expiró. Inténtalo de nuevo.",
  ERROR_CEREMONY_ABORTED: "Cancelaste el inicio de sesión con Passkey.",
  ERROR_INVALID_DOMAIN:
    "Este dominio no está autorizado para usar Passkeys. Revisa la configuración.",
  ERROR_INVALID_RP_ID:
    "La configuración de Passkeys (RP ID) no coincide con este dominio.",
  ERROR_AUTHENTICATOR_GENERAL_ERROR:
    "No pudimos usar la Passkey de este dispositivo. Inténtalo de nuevo.",
  ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT:
    "Este dispositivo no admite Passkeys discoverables.",
  ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT:
    "Este dispositivo no admite la verificación necesaria para Passkeys.",
  ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED:
    "Esta Passkey ya está registrada en tu cuenta.",
  NotAllowedError: "Cancelaste la operación de Passkey o no está permitida.",
};

function messageHintsPasskeyCancel(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("not allowed") ||
    lower.includes("timed out") ||
    lower.includes("abort") ||
    lower.includes("cancel")
  );
}

export function mapAuthError(
  error: AuthError | { message: string; code?: string; name?: string },
): string {
  const code = "code" in error && error.code ? error.code : undefined;

  if (code && FRIENDLY_MESSAGES[code]) {
    return FRIENDLY_MESSAGES[code];
  }

  if (error.message.toLowerCase().includes("provider is not enabled")) {
    return FRIENDLY_MESSAGES.provider_disabled;
  }

  if (
    ("name" in error && error.name === "NotAllowedError") ||
    messageHintsPasskeyCancel(error.message)
  ) {
    return FRIENDLY_MESSAGES.NotAllowedError;
  }

  if (
    error.message.toLowerCase().includes("passkey") ||
    error.message.toLowerCase().includes("webauthn")
  ) {
    return "No pudimos completar la operación con Passkey. Inténtalo de nuevo.";
  }

  return "No pudimos completar la operación. Inténtalo de nuevo.";
}

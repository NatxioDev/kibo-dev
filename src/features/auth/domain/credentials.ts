/**
 * Reglas de mail y contraseña para el registro con mail.
 * Supabase vuelve a validar del lado del servidor; esto solo da un aviso
 * temprano y en castellano antes de llamar a la API.
 */

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignora lo que pasa de 72 bytes; cortamos antes para no confundir. */
export const PASSWORD_MAX_LENGTH = 72;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validateEmail(value: string): string | null {
  const email = normalizeEmail(value);
  if (!email) return "Escribe tu mail.";
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return "Ese mail no parece válido.";
  }
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return "Escribe una contraseña.";
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `La contraseña necesita al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }
  if (new TextEncoder().encode(value).length > PASSWORD_MAX_LENGTH) {
    return `La contraseña puede tener hasta ${PASSWORD_MAX_LENGTH} caracteres.`;
  }
  return null;
}

export function validateNewPassword(
  password: string,
  confirmation: string,
): { password?: string; confirmation?: string } | null {
  const passwordError = validatePassword(password);
  if (passwordError) return { password: passwordError };
  if (password !== confirmation) {
    return { confirmation: "Las contraseñas no coinciden." };
  }
  return null;
}

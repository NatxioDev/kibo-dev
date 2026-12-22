import type { ServiceResult } from "@/core/domain/ServiceResult";
import type { PasskeyCredential } from "@/features/auth/domain/Passkey";
import type { AuthResult } from "@/types/auth";

export type PasswordCredentials = {
  email: string;
  password: string;
  /** Token de Turnstile, solo si el captcha está configurado. */
  captchaToken?: string;
};

export type EmailRequest = {
  email: string;
  /** A dónde vuelve el enlace del mail. */
  redirectTo: string;
  captchaToken?: string;
};

/**
 * `needsConfirmation`: Supabase no abrió sesión y espera que la persona toque
 * el enlace del mail. Con "Confirm email" apagado entra directo.
 */
export type SignUpOutcome = { needsConfirmation: boolean };

export interface AuthRepository {
  signInWithGoogle(redirectTo: string): Promise<AuthResult>;
  signInWithPasskey(): Promise<AuthResult>;
  signInWithPassword(input: PasswordCredentials): Promise<AuthResult>;
  signUpWithPassword(
    input: PasswordCredentials & { emailRedirectTo: string },
  ): Promise<ServiceResult<SignUpOutcome>>;
  resendSignupEmail(input: EmailRequest): Promise<AuthResult>;
  requestPasswordReset(input: EmailRequest): Promise<AuthResult>;
  updatePassword(password: string): Promise<AuthResult>;
  registerPasskey(friendlyName?: string): Promise<AuthResult>;
  listPasskeys(): Promise<ServiceResult<PasskeyCredential[]>>;
  updatePasskey(id: string, friendlyName: string): Promise<AuthResult>;
  deletePasskey(id: string): Promise<AuthResult>;
  signOut(): Promise<AuthResult>;
}

import type {
  AuthRepository,
  PasswordCredentials,
} from "@/features/auth/domain/Auth.repository";
import { normalizeEmail, validateEmail } from "@/features/auth/domain/credentials";
import type { AuthResult } from "@/types/auth";

export class SignInWithPassword {
  constructor(private readonly authRepository: AuthRepository) {}

  execute(input: PasswordCredentials): Promise<AuthResult> {
    const emailError = validateEmail(input.email);
    if (emailError) return Promise.resolve({ success: false, error: emailError });
    if (!input.password) {
      return Promise.resolve({ success: false, error: "Escribe tu contraseña." });
    }

    return this.authRepository.signInWithPassword({
      ...input,
      email: normalizeEmail(input.email),
    });
  }
}

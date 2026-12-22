import type { ServiceResult } from "@/core/domain/ServiceResult";
import type {
  AuthRepository,
  PasswordCredentials,
  SignUpOutcome,
} from "@/features/auth/domain/Auth.repository";
import {
  normalizeEmail,
  validateEmail,
  validatePassword,
} from "@/features/auth/domain/credentials";

export class SignUpWithPassword {
  constructor(private readonly authRepository: AuthRepository) {}

  execute(
    input: PasswordCredentials & { emailRedirectTo: string },
  ): Promise<ServiceResult<SignUpOutcome>> {
    const error = validateEmail(input.email) ?? validatePassword(input.password);
    if (error) return Promise.resolve({ success: false, error });

    return this.authRepository.signUpWithPassword({
      ...input,
      email: normalizeEmail(input.email),
    });
  }
}

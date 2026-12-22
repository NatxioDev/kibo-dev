import type {
  AuthRepository,
  EmailRequest,
} from "@/features/auth/domain/Auth.repository";
import { normalizeEmail, validateEmail } from "@/features/auth/domain/credentials";
import type { AuthResult } from "@/types/auth";

export class ResendSignupEmail {
  constructor(private readonly authRepository: AuthRepository) {}

  execute(input: EmailRequest): Promise<AuthResult> {
    const error = validateEmail(input.email);
    if (error) return Promise.resolve({ success: false, error });

    return this.authRepository.resendSignupEmail({
      ...input,
      email: normalizeEmail(input.email),
    });
  }
}

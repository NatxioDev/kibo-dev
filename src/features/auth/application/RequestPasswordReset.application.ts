import type {
  AuthRepository,
  EmailRequest,
} from "@/features/auth/domain/Auth.repository";
import { normalizeEmail, validateEmail } from "@/features/auth/domain/credentials";
import type { AuthResult } from "@/types/auth";

export class RequestPasswordReset {
  constructor(private readonly authRepository: AuthRepository) {}

  execute(input: EmailRequest): Promise<AuthResult> {
    const error = validateEmail(input.email);
    if (error) return Promise.resolve({ success: false, error });

    return this.authRepository.requestPasswordReset({
      ...input,
      email: normalizeEmail(input.email),
    });
  }
}

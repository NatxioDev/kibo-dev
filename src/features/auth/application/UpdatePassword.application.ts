import type { AuthRepository } from "@/features/auth/domain/Auth.repository";
import { validateNewPassword } from "@/features/auth/domain/credentials";
import type { AuthResult } from "@/types/auth";

export class UpdatePassword {
  constructor(private readonly authRepository: AuthRepository) {}

  execute(password: string, confirmation: string): Promise<AuthResult> {
    const errors = validateNewPassword(password, confirmation);
    if (errors) {
      const error = errors.password ?? errors.confirmation ?? "";
      return Promise.resolve({ success: false, error });
    }

    return this.authRepository.updatePassword(password);
  }
}

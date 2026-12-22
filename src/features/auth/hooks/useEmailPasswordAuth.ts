"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useDependencyContext } from "@/core/context/dependency/useDependencyContext";
import { SignInWithPassword } from "@/features/auth/application/SignInWithPassword.application";
import { SignUpWithPassword } from "@/features/auth/application/SignUpWithPassword.application";
import { checkEmailPath, confirmUrl } from "@/features/auth/domain/emailLinks";
import { normalizeEmail } from "@/features/auth/domain/credentials";
import { EMAIL_NOT_CONFIRMED_MESSAGE } from "@/features/auth/infrastructure/supabase/mapAuthError";

export type EmailAuthMode = "signin" | "signup";

type SubmitInput = {
  mode: EmailAuthMode;
  email: string;
  password: string;
  captchaToken?: string;
};

export function useEmailPasswordAuth(next?: string | null, initialError?: string | null) {
  const router = useRouter();
  const { authRepository } = useDependencyContext();
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notConfirmed, setNotConfirmed] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [isPending, startTransition] = useTransition();

  function enterApp() {
    setRedirecting(true);
    router.push(next ?? "/");
    router.refresh();
  }

  function submit(input: SubmitInput, onSettled?: () => void) {
    setError(null);
    setNotConfirmed(false);

    startTransition(async () => {
      if (input.mode === "signin") {
        const result = await new SignInWithPassword(authRepository).execute(input);
        onSettled?.();
        if (!result.success) {
          setError(result.error);
          setNotConfirmed(result.error === EMAIL_NOT_CONFIRMED_MESSAGE);
          return;
        }
        enterApp();
        return;
      }

      const result = await new SignUpWithPassword(authRepository).execute({
        ...input,
        emailRedirectTo: confirmUrl(window.location.origin, { next }),
      });
      onSettled?.();
      if (!result.success) {
        setError(result.error);
        return;
      }

      if (result.data.needsConfirmation) {
        setRedirecting(true);
        router.push(checkEmailPath(normalizeEmail(input.email), next));
        return;
      }

      enterApp();
    });
  }

  return {
    submit,
    error,
    notConfirmed,
    loading: isPending || redirecting,
    redirecting,
    clearError: () => {
      setError(null);
      setNotConfirmed(false);
    },
  };
}

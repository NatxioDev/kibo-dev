"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useDependencyContext } from "@/core/context/dependency/useDependencyContext";
import { SignInWithPasskey } from "@/features/auth/application/SignInWithPasskey.application";

export function usePasskeySignIn(next?: string | null) {
  const router = useRouter();
  const { authRepository } = useDependencyContext();
  const [error, setError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [isPending, startTransition] = useTransition();

  function signIn() {
    setError(null);

    startTransition(async () => {
      const result = await new SignInWithPasskey(authRepository).execute();

      if (!result.success) {
        setError(result.error);
        return;
      }

      setRedirecting(true);
      router.push(next ?? "/");
      router.refresh();
    });
  }

  return { signIn, error, loading: isPending || redirecting, redirecting };
}

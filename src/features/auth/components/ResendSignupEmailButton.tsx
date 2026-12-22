"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { useDependencyContext } from "@/core/context/dependency/useDependencyContext";
import { ResendSignupEmail } from "@/features/auth/application/ResendSignupEmail.application";
import { useCaptcha } from "@/features/auth/components/CaptchaWidget";
import { confirmUrl } from "@/features/auth/domain/emailLinks";
import { useCooldown } from "@/features/auth/hooks/useCooldown";
import { AuthErrorMessage } from "./AuthErrorMessage";

export function ResendSignupEmailButton({
  email,
  next,
}: {
  email: string;
  next?: string | null;
}) {
  const { authRepository } = useDependencyContext();
  const captcha = useCaptcha();
  const cooldown = useCooldown();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();

  function resend() {
    setError(null);
    setSent(false);
    startTransition(async () => {
      const result = await new ResendSignupEmail(authRepository).execute({
        email,
        redirectTo: confirmUrl(window.location.origin, { next }),
        captchaToken: captcha.token,
      });
      captcha.reset();
      if (!result.success) {
        setError(result.error);
        return;
      }
      setSent(true);
      cooldown.start();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {captcha.widget}
      <Button
        variant="secondary"
        size="lg"
        onClick={resend}
        loading={isPending}
        disabled={!captcha.ready || cooldown.seconds > 0}
        className="w-full"
      >
        {cooldown.seconds > 0
          ? `Puedes pedir otro en ${cooldown.seconds} s`
          : "Reenviar el mail"}
      </Button>
      {sent ? (
        <p className="text-center text-sm text-income" role="status">
          Listo, te enviamos otro enlace.
        </p>
      ) : null}
      <AuthErrorMessage message={error} />
    </div>
  );
}

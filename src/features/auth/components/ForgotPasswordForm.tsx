"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, inputClassName } from "@/components/ui/Field";
import { useDependencyContext } from "@/core/context/dependency/useDependencyContext";
import { RequestPasswordReset } from "@/features/auth/application/RequestPasswordReset.application";
import { useCaptcha } from "@/features/auth/components/CaptchaWidget";
import { confirmUrl } from "@/features/auth/domain/emailLinks";
import { useReportWelcomeActivity } from "@/features/welcome/welcomeMascot";
import { AuthErrorMessage } from "./AuthErrorMessage";

export function ForgotPasswordForm({ initialError }: { initialError?: string | null }) {
  const { authRepository } = useDependencyContext();
  const captcha = useCaptcha();
  const emailId = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();
  useReportWelcomeActivity(isPending ? "busy" : error ? "error" : "idle");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await new RequestPasswordReset(authRepository).execute({
        email,
        redirectTo: confirmUrl(window.location.origin, { flow: "recovery" }),
        captchaToken: captcha.token,
      });
      captcha.reset();
      if (!result.success) {
        setError(result.error);
        return;
      }
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-2 text-center" role="status">
        <p className="font-semibold text-foreground">Revisa tu mail</p>
        <p className="text-sm text-pretty text-muted-foreground">
          Si hay una cuenta con ese mail, te llega un enlace para crear una
          contraseña nueva. Si no lo ves en unos minutos, mira en spam.
        </p>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <p className="text-sm text-pretty text-muted-foreground">
        Escribe el mail de tu cuenta y te enviamos un enlace para crear una
        contraseña nueva.
      </p>
      <Field label="Mail" htmlFor={emailId}>
        <input
          id={emailId}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={inputClassName}
          placeholder="tu@mail.com"
          required
        />
      </Field>
      {captcha.widget}
      <Button
        type="submit"
        size="lg"
        loading={isPending}
        disabled={!captcha.ready}
        className="w-full"
      >
        Enviarme el enlace
      </Button>
      <AuthErrorMessage message={error} />
    </form>
  );
}

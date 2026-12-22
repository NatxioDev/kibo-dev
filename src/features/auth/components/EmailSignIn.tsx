"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { Pressable } from "@/components/motion/Pressable";
import { Button } from "@/components/ui/Button";
import { Field, inputClassName } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { useCaptcha } from "@/features/auth/components/CaptchaWidget";
import { PASSWORD_MIN_LENGTH } from "@/features/auth/domain/credentials";
import { checkEmailPath } from "@/features/auth/domain/emailLinks";
import {
  type EmailAuthMode,
  useEmailPasswordAuth,
} from "@/features/auth/hooks/useEmailPasswordAuth";
import { useReportWelcomeActivity } from "@/features/welcome/welcomeMascot";
import { AuthErrorMessage } from "./AuthErrorMessage";
import { PasswordInput } from "./PasswordInput";
import { RedirectOverlay } from "./RedirectOverlay";

function MailIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0 text-foreground"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

type EmailSignInProps = {
  next?: string | null;
  initialError?: string | null;
};

export function EmailSignIn({ next, initialError }: EmailSignInProps) {
  const [open, setOpen] = useState(Boolean(initialError));
  const [mode, setMode] = useState<EmailAuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const captcha = useCaptcha();
  const { submit, error, notConfirmed, loading, redirecting, clearError } =
    useEmailPasswordAuth(next, initialError);
  const emailId = useId();
  const passwordId = useId();
  useReportWelcomeActivity(loading ? "busy" : error ? "error" : "idle");

  if (!open) {
    return (
      <Pressable>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => setOpen(true)}
          className="w-full gap-3"
        >
          <MailIcon />
          Continuar con mail
        </Button>
      </Pressable>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit(
      { mode, email, password, captchaToken: captcha.token },
      captcha.reset,
    );
  }

  const isSignup = mode === "signup";

  return (
    <form className="flex w-full flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <Segmented
        label="Entrar o crear cuenta"
        value={mode}
        onChange={(value) => {
          setMode(value);
          clearError();
        }}
        options={[
          { value: "signin", label: "Entrar" },
          { value: "signup", label: "Crear cuenta" },
        ]}
      />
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
      <Field
        label="Contraseña"
        htmlFor={passwordId}
        hint={isSignup ? `Mínimo ${PASSWORD_MIN_LENGTH} caracteres.` : undefined}
      >
        <PasswordInput
          id={passwordId}
          autoComplete={isSignup ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={isSignup ? PASSWORD_MIN_LENGTH : undefined}
          required
        />
      </Field>
      {captcha.widget}
      <Pressable>
        <Button
          type="submit"
          size="lg"
          loading={loading}
          disabled={!captcha.ready}
          className="w-full"
        >
          {isSignup ? "Crear cuenta" : "Entrar"}
        </Button>
      </Pressable>
      <AuthErrorMessage message={error} />
      {notConfirmed && email ? (
        <Link
          href={checkEmailPath(email.trim().toLowerCase(), next)}
          className="text-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Reenviar el mail de confirmación
        </Link>
      ) : null}
      {isSignup ? null : (
        <Link
          href="/login/forgot"
          className="text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          ¿Olvidaste tu contraseña?
        </Link>
      )}
      {redirecting ? (
        <RedirectOverlay label={isSignup ? "Creando tu cuenta…" : "Entrando a Kibo…"} />
      ) : null}
    </form>
  );
}

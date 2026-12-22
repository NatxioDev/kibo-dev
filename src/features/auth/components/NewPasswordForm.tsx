"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useDependencyContext } from "@/core/context/dependency/useDependencyContext";
import { UpdatePassword } from "@/features/auth/application/UpdatePassword.application";
import { PASSWORD_MIN_LENGTH } from "@/features/auth/domain/credentials";
import { AuthErrorMessage } from "./AuthErrorMessage";
import { PasswordInput } from "./PasswordInput";

type NewPasswordFormProps = {
  doneHref: string;
  doneLabel: string;
};

export function NewPasswordForm({ doneHref, doneLabel }: NewPasswordFormProps) {
  const router = useRouter();
  const { authRepository } = useDependencyContext();
  const passwordId = useId();
  const confirmationId = useId();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await new UpdatePassword(authRepository).execute(
        password,
        confirmation,
      );
      if (!result.success) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  if (saved) {
    return (
      <div className="flex flex-col gap-4 text-center" role="status">
        <p className="font-semibold text-foreground">
          Listo, tu contraseña quedó guardada.
        </p>
        <p className="text-sm text-muted-foreground">
          La próxima vez puedes entrar con tu mail y esta contraseña.
        </p>
        <Button href={doneHref} size="lg" className="w-full">
          {doneLabel}
        </Button>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <Field
        label="Contraseña nueva"
        htmlFor={passwordId}
        hint={`Mínimo ${PASSWORD_MIN_LENGTH} caracteres.`}
      >
        <PasswordInput
          id={passwordId}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={PASSWORD_MIN_LENGTH}
          required
        />
      </Field>
      <Field label="Repite la contraseña" htmlFor={confirmationId}>
        <PasswordInput
          id={confirmationId}
          autoComplete="new-password"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          required
        />
      </Field>
      <Button type="submit" size="lg" loading={isPending} className="w-full">
        Guardar contraseña
      </Button>
      <AuthErrorMessage message={error} />
    </form>
  );
}

"use client";

import { useEffect, useRef, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { inputClassName, labelClassName } from "@/components/ui/Field";
import { useDependencyContext } from "@/core/context/dependency/useDependencyContext";
import {
  deletePaymentQrAction,
  savePaymentQrAction,
} from "@/features/payment-qr/actions/paymentQr.action";
import { PaymentQrViewer } from "@/features/payment-qr/components/PaymentQrViewer";
import { PAYMENT_QR_CONSENT_VERSION } from "@/features/payment-qr/domain/constants";
import {
  PAYMENT_QR_CONSENT_TEXT,
  PAYMENT_QR_DELETE_DESCRIPTION,
  PAYMENT_QR_DELETE_TITLE,
  PAYMENT_QR_FILE_HINT,
  PAYMENT_QR_GOOGLE_REAUTH_NOTE,
  PAYMENT_QR_REPLACE_WARNING,
  PAYMENT_QR_UPLOAD_INTRO,
} from "@/features/payment-qr/domain/copy";
import type { PaymentQrImage } from "@/features/payment-qr/domain/models";
import { addMonthsToIsoDate, todayInBolivia } from "@/features/payment-qr/domain/validity";
import { validatePaymentQrFile } from "@/features/payment-qr/domain/validatePaymentQrFile";
import { createClient } from "@/lib/supabase/client";

type PaymentQrSettingsProps = {
  currentUserId: string;
  ownerName: string;
  image: PaymentQrImage | null;
  imageError: string | null;
};

export function PaymentQrSettings({
  currentUserId,
  ownerName,
  image,
  imageError,
}: PaymentQrSettingsProps) {
  const router = useRouter();
  const needsConsent = !image || image.consentVersion !== PAYMENT_QR_CONSENT_VERSION;
  const formKey = [
    image?.uploadedAt ?? "new",
    image?.replacedAt ?? "",
    image?.label ?? "",
    image?.manualExpiresOn ?? "",
    image?.consentVersion ?? "",
  ].join("|");

  return (
    <div className="flex flex-col gap-4">
      {image || imageError ? (
        <PaymentQrViewer
          ownerId={currentUserId}
          ownerName={ownerName}
          viewerIsOwner
          image={image}
          notice={null}
          imageError={imageError}
          balanceHint={null}
        />
      ) : null}
      <PaymentQrForm
        key={formKey}
        currentUserId={currentUserId}
        hasImage={Boolean(image)}
        needsConsent={needsConsent}
        initialLabel={image?.label ?? ""}
        initialExpiry={image?.manualExpiresOn ?? ""}
        onSaved={() => router.refresh()}
      />
      {image ? <DeleteQrButton onDeleted={() => router.refresh()} /> : null}
    </div>
  );
}

function PaymentQrForm({
  currentUserId,
  hasImage,
  needsConsent,
  initialLabel,
  initialExpiry,
  onSaved,
}: {
  currentUserId: string;
  hasImage: boolean;
  needsConsent: boolean;
  initialLabel: string;
  initialExpiry: string;
  onSaved: () => void;
}) {
  const { authRepository } = useDependencyContext();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [reauthError, setReauthError] = useState<string | null>(null);
  const [pendingForm, setPendingForm] = useState<FormData | null>(null);
  const [consent, setConsent] = useState(false);
  const [expiresOn, setExpiresOn] = useState(initialExpiry);
  const [showDatePicker, setShowDatePicker] = useState(Boolean(initialExpiry));
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pickedName, setPickedName] = useState<string | null>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    setFileError(null);
    setPreviewUrl(null);
    setPickedName(null);
    if (!file) return;

    const result = validatePaymentQrFile(new Uint8Array(await file.arrayBuffer()));
    if (!result.ok) {
      setFileError(result.error);
      input.value = "";
      return;
    }

    setPreviewUrl(URL.createObjectURL(file));
    setPickedName(file.name);
  }

  function chooseExpiry(months: number | null) {
    if (months === null) {
      setExpiresOn("");
      setShowDatePicker(false);
      return;
    }
    setExpiresOn(addMonthsToIsoDate(todayInBolivia(new Date()), months));
    setShowDatePicker(true);
  }

  function submitForm(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await savePaymentQrAction(formData);
      if (!result.success) {
        if (result.code === "reauth_required") {
          setPendingForm(formData);
          setReauthError(null);
          setReauthOpen(true);
          return;
        }
        setError(result.error);
        return;
      }
      setReauthOpen(false);
      setPendingForm(null);
      onSaved();
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fileError) return;
    const formData = new FormData(event.currentTarget);
    const file = formData.get("file");
    const hasFile = file instanceof File && file.size > 0;
    if (!hasImage && !hasFile) {
      setError("Elige la imagen que te dio tu banco.");
      return;
    }
    if (needsConsent && !consent) {
      setError("Para guardar el QR, acepta el consentimiento.");
      return;
    }
    if (hasFile && needsConsent) formData.set("consent", "on");
    submitForm(formData);
  }

  function confirmWithPasskey() {
    if (!pendingForm) return;
    const formData = pendingForm;
    setReauthError(null);
    startTransition(async () => {
      const result = await authRepository.signInWithPasskey();
      if (!result.success) {
        setReauthError(result.error);
        return;
      }
      const { data } = await createClient().auth.getUser();
      if (data.user?.id !== currentUserId) {
        setReauthError("Entraste con otra cuenta. Vuelve a entrar con la tuya.");
        return;
      }
      const saved = await savePaymentQrAction(formData);
      if (!saved.success) {
        if (saved.code === "reauth_required") {
          setReauthError(saved.error);
          return;
        }
        setReauthOpen(false);
        setError(saved.error);
        return;
      }
      setReauthOpen(false);
      setPendingForm(null);
      onSaved();
    });
  }

  function confirmWithGoogle() {
    setReauthError(null);
    startTransition(async () => {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/settings/qr")}`;
      const result = await authRepository.signInWithGoogle(redirectTo);
      if (!result.success) setReauthError(result.error);
    });
  }

  return (
    <>
      <Card as="form" onSubmit={onSubmit} className="flex flex-col gap-4 px-5 py-5">
        <p className="text-sm text-pretty text-muted-foreground">{PAYMENT_QR_UPLOAD_INTRO}</p>
        <div className="flex flex-col gap-2">
          <span className={labelClassName}>Imagen</span>
          <label
            className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-surface-muted px-4 text-sm font-semibold text-foreground transition active:scale-[0.99] focus-within:ring-2 focus-within:ring-primary/50"
          >
            <input
              id="payment-qr-file"
              name="file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={pending}
              onChange={onFileChange}
              className="sr-only"
            />
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3 16.5V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2.5M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5" />
            </svg>
            {hasImage ? "Elegir otra imagen" : "Elegir imagen del QR"}
          </label>
          {previewUrl ? (
            <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local del archivo elegido */}
              <img
                src={previewUrl}
                alt="Vista previa del QR elegido"
                className="mx-auto max-h-64 w-auto rounded-xl object-contain"
              />
              {pickedName ? (
                <p className="truncate text-xs text-muted-foreground">{pickedName}</p>
              ) : null}
            </div>
          ) : null}
          {fileError ? <p className="text-sm text-expense">{fileError}</p> : null}
          <p className="text-sm text-muted-foreground">{PAYMENT_QR_FILE_HINT}</p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="payment-qr-label" className={labelClassName}>
            Etiqueta (opcional)
          </label>
          <input
            id="payment-qr-label"
            name="label"
            type="text"
            maxLength={40}
            defaultValue={initialLabel}
            disabled={pending}
            placeholder="Por ejemplo, el nombre del banco"
            className={inputClassName}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className={labelClassName}>¿Hasta cuándo vale?</span>
          <div className="flex flex-wrap gap-2">
            <ChoiceChip selected={false} onSelect={() => chooseExpiry(1)} disabled={pending} className="min-h-11 px-4">
              1 mes
            </ChoiceChip>
            <ChoiceChip selected={false} onSelect={() => chooseExpiry(3)} disabled={pending} className="min-h-11 px-4">
              3 meses
            </ChoiceChip>
            <ChoiceChip selected={!showDatePicker} onSelect={() => chooseExpiry(null)} disabled={pending} className="min-h-11 px-4">
              Sin fecha
            </ChoiceChip>
            <ChoiceChip
              selected={showDatePicker}
              onSelect={() => {
                setShowDatePicker(true);
                requestAnimationFrame(() => dateInputRef.current?.focus());
              }}
              disabled={pending}
              className="min-h-11 px-4"
            >
              Elegir fecha
            </ChoiceChip>
          </div>
          {showDatePicker ? (
            <input
              ref={dateInputRef}
              id="payment-qr-expires"
              name="manualExpiresOn"
              type="date"
              value={expiresOn}
              min="2000-01-01"
              max="2100-12-31"
              disabled={pending}
              onChange={(event) => setExpiresOn(event.target.value)}
              className={inputClassName}
            />
          ) : null}
          <p className="text-sm text-muted-foreground">
            Kibo no lee la imagen. El estado Vigente, Vencido o Vigencia desconocida sale solo de esta fecha.
          </p>
        </div>
        {needsConsent ? (
          <label className="flex min-h-12 cursor-pointer items-start gap-3 py-1 text-sm text-pretty text-foreground">
            <input
              type="checkbox"
              name="consent"
              checked={consent}
              disabled={pending}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-1 size-5 shrink-0 accent-primary"
            />
            <span>
              {PAYMENT_QR_CONSENT_TEXT}{" "}
              <Link href="/privacy#qr-de-cobro" className="font-semibold text-primary">
                Ver la política de privacidad
              </Link>{" "}
              y los{" "}
              <Link href="/terms#qr-de-cobro" className="font-semibold text-primary">
                términos
              </Link>
            </span>
          </label>
        ) : (
          <p className="text-sm text-pretty text-muted-foreground">
            Ya aceptaste guardar la imagen solo para mostrarla a quienes te deben. Puedes quitarla cuando quieras.
          </p>
        )}
        {error ? <Alert>{error}</Alert> : null}
        <Button type="submit" loading={pending} disabled={reauthOpen}>
          {pending ? "Guardando…" : hasImage ? "Guardar cambios" : "Subir QR"}
        </Button>
      </Card>

      <BottomSheet
        open={reauthOpen}
        title="Confirma que eres tú"
        description={`${PAYMENT_QR_REPLACE_WARNING} ${PAYMENT_QR_GOOGLE_REAUTH_NOTE}`}
        onClose={() => {
          if (pending) return;
          setReauthOpen(false);
          setPendingForm(null);
        }}
      >
        {reauthError ? (
          <p className="mb-4 text-sm text-expense" role="alert">
            {reauthError}
          </p>
        ) : null}
        <div className="flex flex-col gap-2 pb-2">
          <Button type="button" size="lg" onClick={confirmWithPasskey} loading={pending}>
            {pending ? "Confirmando…" : "Confirmar con Passkey"}
          </Button>
          <Button type="button" size="lg" variant="secondary" onClick={confirmWithGoogle} disabled={pending}>
            Confirmar con Google
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}

function DeleteQrButton({ onDeleted }: { onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await deletePaymentQrAction();
      if (!result.success) {
        setError(result.error);
        return;
      }
      setOpen(false);
      onDeleted();
    });
  }

  return (
    <>
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
        Eliminar QR
      </Button>
      <ConfirmDialog
        open={open}
        title={PAYMENT_QR_DELETE_TITLE}
        description={PAYMENT_QR_DELETE_DESCRIPTION}
        confirmLabel="Eliminar QR"
        pendingLabel="Eliminando…"
        loading={pending}
        error={error}
        onConfirm={confirm}
        onClose={() => {
          if (!pending) setOpen(false);
        }}
      />
    </>
  );
}

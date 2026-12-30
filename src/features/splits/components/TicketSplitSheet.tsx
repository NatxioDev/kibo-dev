"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { KiboLoader } from "@/components/mascot/KiboLoader";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Currency, type CurrencyCode } from "@/core/domain/value-objects";
import { friendName } from "@/features/friends/components/FriendRow";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import { ProfileAvatar } from "@/features/profile/components/ProfileAvatar";
import type { ItemizedDraft } from "@/features/splits/domain/itemizedPayload";
import {
  guestIdFor,
  isGuestId,
  parseGuestNames,
  type DraftGuest,
} from "@/features/splits/domain/guests";
import { computeItemizedSplit, lineTotalCents } from "@/features/splits/domain/itemizedSplit";
import { fromCents, toCents } from "@/features/splits/domain/splitAmount";
import { alsoClaimedLabel, shortName } from "@/features/splits/domain/splitCopy";
import {
  assignsUnits,
  countsUnits,
  marksAskToShare,
  PAYER_ID,
  sharedOwners,
  toItemizedDraft,
  unitsClaimed,
  type ClaimMap,
  type TicketLineInput,
  type TipChoice,
} from "@/features/splits/domain/ticketDraft";
import { getCaptureQuotaAction } from "@/features/splits/actions/split.action";
import {
  getPayerClaimSessionAction,
  openClaimSessionAction,
} from "@/features/splits/actions/claimSession.action";
import {
  markedCount,
  marksToClaims,
  type PayerClaimSession,
} from "@/features/splits/domain/claimSession";
import { showToast } from "@/components/ui/Toast";
import { quotaLabel, type CaptureQuota } from "@/features/splits/domain/captureQuota";
import type { ReconciledTicket } from "@/features/splits/domain/ticketReading";
import { prepareTicketPhoto } from "@/features/splits/components/prepareTicketPhoto";
import { AmountInput } from "@/features/transactions/components/AmountInput";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type Step = "source" | "items" | "people" | "assign" | "tip";

type LineForm = {
  id: string;
  name: string;
  quantity: string;
  unitPrice: string;
  source: "manual" | "photo";
  /** La foto no se leyó bien en esta línea; se apaga al editarla. */
  doubtful?: boolean;
  /** Varias unidades compartidas entre algunas personas (2 jarras entre 3). */
  shared?: boolean;
};

/** Lo que dijo el ticket leído de la foto, para avisar si no cuadra. */
type ReadingInfo = {
  printedTotalCents: number | null;
  otherChargesCents: number;
};

export type TicketSplitState = {
  lines: LineForm[];
  /** Amigos e invitados sin cuenta ("guest:..."), en el orden en que se sumaron. */
  friendIds: string[];
  guests?: DraftGuest[];
  /** Link para que cada uno marque lo suyo (KIBO-183). */
  claimLink?: { id: string; token: string; signature: string } | null;
  claims: ClaimMap;
  tip: TipChoice;
  reading: ReadingInfo | null;
};

type TicketSplitSheetProps = {
  open: boolean;
  onClose: () => void;
  friends: FriendProfile[];
  currency: CurrencyCode;
  /** Lo que ya se cargó, para volver a editar. */
  initial: TicketSplitState | null;
  onDone: (draft: ItemizedDraft, totalCents: number, state: TicketSplitState) => void;
};

let nextLineId = 0;
function newLine(): LineForm {
  nextLineId += 1;
  return {
    id: `l${Date.now().toString(36)}${nextLineId}`,
    name: "",
    quantity: "1",
    unitPrice: "",
    source: "manual",
  };
}

function linesFromTicket(ticket: ReconciledTicket): LineForm[] {
  return ticket.lines.map((line) => ({
    ...newLine(),
    name: line.name,
    quantity: String(line.quantity),
    unitPrice: String(fromCents(line.unitPriceCents)),
    source: "photo" as const,
    doubtful: line.doubtful,
  }));
}

type PhotoState =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "error"; message: string }
  | { kind: "quota"; quota: CaptureQuota | null };

function parseQuantity(raw: string): number {
  const value = Number(raw.replace(",", "."));
  return Number.isFinite(value) && value > 0 ? Math.round(value * 1000) / 1000 : 0;
}

function toInputs(lines: LineForm[]): TicketLineInput[] {
  return lines
    .map((line) => ({
      id: line.id,
      name: line.name.trim(),
      quantity: parseQuantity(line.quantity),
      unitPriceCents: toCents(Number(line.unitPrice || 0)),
      source: line.source,
      ...(line.shared ? { shared: true } : {}),
    }))
    .filter((line) => line.name && line.quantity > 0 && lineTotalCents(line.quantity, line.unitPriceCents) > 0);
}

const STEPS: Step[] = ["items", "people", "assign", "tip"];
const STEP_TITLES: Record<Step, string> = {
  source: "Dividir por productos",
  items: "Productos del ticket",
  people: "¿Quiénes estaban?",
  assign: "¿Qué pidió cada uno?",
  tip: "¿Dejaron propina?",
};

/**
 * Reparto por productos (KIBO-116/117): cargas el ticket, eliges quiénes
 * estaban, asignas lo de cada uno y la propina. Devuelve el borrador listo
 * para guardar con el gasto.
 */
export function TicketSplitSheet({
  open,
  onClose,
  friends,
  currency,
  initial,
  onDone,
}: TicketSplitSheetProps) {
  const money = Currency.from(currency);
  const [step, setStep] = useState<Step>(initial ? "items" : "source");
  const [lines, setLines] = useState<LineForm[]>(() => initial?.lines ?? [newLine()]);
  const [friendIds, setFriendIds] = useState<string[]>(() => initial?.friendIds ?? []);
  const [guests, setGuests] = useState<DraftGuest[]>(() => initial?.guests ?? []);
  const [guestName, setGuestName] = useState("");
  const [claimLink, setClaimLink] = useState<TicketSplitState["claimLink"]>(
    () => initial?.claimLink ?? null,
  );
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkView, setLinkView] = useState<PayerClaimSession | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [claims, setClaims] = useState<ClaimMap>(() => initial?.claims ?? {});
  const [tip, setTip] = useState<TipChoice>(
    () => initial?.tip ?? { kind: "percent", basisPoints: 1000, split: "proportional" },
  );
  const [fixedTip, setFixedTip] = useState(() =>
    initial?.tip.kind === "fixed" ? String(fromCents(initial.tip.cents)) : "",
  );
  const [person, setPerson] = useState<string>(PAYER_ID);
  const [reading, setReading] = useState<ReadingInfo | null>(() => initial?.reading ?? null);
  const [quota, setQuota] = useState<CaptureQuota | null>(null);
  const [photo, setPhoto] = useState<PhotoState>({ kind: "idle" });
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // Se pide al abrir: la hoja queda montada entre aperturas para no perder lo cargado.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void getCaptureQuotaAction().then((result) => {
      if (!cancelled && result.success) setQuota(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);
  const [query, setQuery] = useState("");

  const inputs = useMemo(() => toInputs(lines), [lines]);
  const subtotalCents = inputs.reduce(
    (acc, line) => acc + lineTotalCents(line.quantity, line.unitPriceCents),
    0,
  );
  const people = [PAYER_ID, ...friendIds];
  const otherChargesCents = reading?.otherChargesCents ?? 0;
  const draft = toItemizedDraft({ lines: inputs, claims, friendIds, tip, otherChargesCents });
  const result = friendIds.length > 0 && inputs.length > 0 ? computeItemizedSplit(draft) : null;
  const breakdown = result?.success ? result.data : null;
  const fmt = (cents: number) => formatMoneyAmount(fromCents(cents), currency);

  const friendById = new Map(friends.map((friend) => [friend.id, friend]));
  const guestById = new Map(guests.map((guest) => [guest.id, guest]));
  const nameOf = (id: string) => {
    if (id === PAYER_ID) return "Tú";
    const guest = guestById.get(id);
    if (guest) return shortName(guest.name);
    const friend = friendById.get(id);
    return friend ? shortName(friendName(friend)) : "Alguien";
  };
  const avatarOf = (id: string, size: number) => {
    if (id === PAYER_ID) return <YouAvatar size={size} />;
    const guest = guestById.get(id);
    if (guest) return <ProfileAvatar avatarUrl={null} name={guest.name} size={size} />;
    const friend = friendById.get(id);
    return friend ? (
      <ProfileAvatar avatarUrl={friend.avatar_url} name={friendName(friend)} size={size} />
    ) : null;
  };

  const unassigned = inputs.filter((line) => unitsClaimed(claims[line.id]) === 0);
  const unassignedCents = unassigned.reduce(
    (acc, line) => acc + lineTotalCents(line.quantity, line.unitPriceCents),
    0,
  );

  function updateLine(id: string, patch: Partial<LineForm>) {
    setLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, ...patch, doubtful: false } : line)),
    );
  }

  async function readPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhoto({ kind: "reading" });

    let image: string;
    try {
      image = await prepareTicketPhoto(file);
    } catch {
      setPhoto({ kind: "error", message: "No pudimos abrir esa foto. Prueba con otra." });
      return;
    }

    let response: Response;
    try {
      response = await fetch("/api/splits/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: crypto.randomUUID(), image }),
      });
    } catch {
      setPhoto({ kind: "error", message: "Sin conexión. Esta foto no cuenta para tu límite." });
      return;
    }

    const body = (await response.json().catch(() => null)) as
      | { ticket?: ReconciledTicket; quota?: CaptureQuota | null; error?: string; code?: string }
      | null;

    if (response.status === 429) {
      const next = body?.quota ?? quota;
      if (next) setQuota(next);
      setPhoto({ kind: "quota", quota: next ?? null });
      return;
    }
    if (!response.ok || !body?.ticket) {
      setPhoto({ kind: "error", message: body?.error ?? "No pudimos leer el ticket. Esta foto no cuenta para tu límite." });
      return;
    }

    const ticket = body.ticket;
    if (body.quota) setQuota(body.quota);
    setLines(linesFromTicket(ticket));
    setClaims({});
    setReading({
      printedTotalCents: ticket.printedTotalCents,
      otherChargesCents: ticket.otherChargesCents,
    });
    if (ticket.tipCents > 0) {
      setTip({ kind: "fixed", cents: ticket.tipCents, split: "proportional" });
      setFixedTip(String(fromCents(ticket.tipCents)));
    }
    setPhoto({ kind: "idle" });
    setStep("items");
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((line) => line.id !== id) : [newLine()]));
    setClaims((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function toggleFriend(id: string) {
    if (friendIds.includes(id)) {
      setFriendIds(friendIds.filter((item) => item !== id));
      const next: ClaimMap = {};
      for (const [lineId, owners] of Object.entries(claims)) {
        const rest = { ...owners };
        delete rest[id];
        next[lineId] = rest;
      }
      setClaims(next);
      if (person === id) setPerson(PAYER_ID);
      if (isGuestId(id)) setGuests(guests.filter((guest) => guest.id !== id));
      return;
    }
    if (friendIds.length < 29) setFriendIds([...friendIds, id]);
  }

  /** Invitados sin cuenta por nombre (KIBO-182); uno o una lista pegada. */
  function addGuests(text: string) {
    const room = Math.max(0, 29 - friendIds.length);
    const names = parseGuestNames(
      text,
      guests.map((guest) => guest.name),
    ).slice(0, room);
    setGuestName("");
    if (names.length === 0) return;
    const added = names.map((name) => ({
      id: guestIdFor(crypto.randomUUID().slice(0, 8)),
      name,
    }));
    setGuests([...guests, ...added]);
    setFriendIds([...friendIds, ...added.map((guest) => guest.id)]);
  }

  function setUnits(lineId: string, who: string, units: number) {
    setClaims((prev) => {
      const owners = { ...(prev[lineId] ?? {}) };
      if (units <= 0) delete owners[who];
      else owners[who] = units;
      return { ...prev, [lineId]: owners };
    });
  }

  function shareWithEveryone(lineId: string) {
    setClaims((prev) => ({ ...prev, [lineId]: {} }));
  }

  /** Cambia una línea de varias unidades entre "por unidades" y "compartida entre algunos". */
  function setLineShared(lineId: string, shared: boolean) {
    setLines((prev) => prev.map((line) => (line.id === lineId ? { ...line, shared } : line)));
    setClaims((prev) => ({ ...prev, [lineId]: shared ? sharedOwners(prev[lineId]) : {} }));
  }

  function goTo(next: Step) {
    setStep(next);
    setLinkOpen(false);
  }

  // Firma de productos y personas: si cambian, el link viejo ya no sirve.
  const claimSignature = JSON.stringify([
    inputs.map((line) => [line.id, line.name, line.quantity, line.unitPriceCents]),
    friendIds.map((id) => [id, nameOf(id)]),
  ]);

  async function openClaimLink() {
    setLinkOpen(true);
    if (claimLink && claimLink.signature === claimSignature) return;
    setLinkBusy(true);
    const result = await openClaimSessionAction({
      currency,
      merchant: null,
      people: friendIds.map((id) => ({
        key: id,
        name: isGuestId(id) ? (guestById.get(id)?.name ?? "Invitado") : nameOf(id),
      })),
      items: inputs.map((line) => ({
        key: line.id,
        name: line.name,
        quantity: line.quantity,
        unitPrice: fromCents(line.unitPriceCents),
        lineTotal: fromCents(lineTotalCents(line.quantity, line.unitPriceCents)),
      })),
    });
    setLinkBusy(false);
    if (!result.success) {
      showToast(result.error);
      setLinkOpen(false);
      return;
    }
    setClaimLink({ ...result.data, signature: claimSignature });
    setLinkView(null);
  }

  // Mientras el link está abierto en pantalla, se ve en vivo quién marcó.
  useEffect(() => {
    if (!open || !linkOpen || !claimLink) return;
    let cancelled = false;
    const load = async () => {
      const result = await getPayerClaimSessionAction(claimLink.id);
      if (!cancelled && result.success) setLinkView(result.data);
    };
    void load();
    const timer = window.setInterval(() => void load(), 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, linkOpen, claimLink]);

  const claimUrl =
    claimLink && typeof window !== "undefined"
      ? `${window.location.origin}/m/${claimLink.token}`
      : null;

  async function shareClaimLink() {
    if (!claimUrl) return;
    const text = `Marca lo que pediste y te digo cuánto te toca: ${claimUrl}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text });
        return;
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
      }
    }
    await copyClaimLink();
  }

  async function copyClaimLink() {
    if (!claimUrl) return;
    try {
      await navigator.clipboard.writeText(claimUrl);
      showToast("Copiamos el link. Pégalo en el grupo.");
    } catch {
      showToast("No pudimos copiar el link.");
    }
  }

  function bringMarks() {
    if (linkView) {
      const next = marksToClaims(linkView, claims);
      setClaims(next);
      // 2 jarras y 3 marcas de una: la línea pasa a compartida entre quienes marcaron.
      setLines((prev) =>
        prev.map((line) => {
          const quantity = parseQuantity(line.quantity);
          return !line.shared && marksAskToShare(quantity, next[line.id])
            ? { ...line, shared: true }
            : line;
        }),
      );
    }
    setLinkOpen(false);
  }

  function finish() {
    if (!breakdown) return;
    const state: TicketSplitState = { lines, friendIds, guests, claimLink, claims, tip, reading };
    const inSplit = guests.filter((guest) => friendIds.includes(guest.id));
    onDone(
      {
        ...draft,
        ...(inSplit.length > 0 ? { guests: inSplit } : {}),
        ...(claimLink ? { claimSessionId: claimLink.id } : {}),
      },
      breakdown.totalCents,
      state,
    );
  }

  const stepIndex = STEPS.indexOf(step);
  const description =
    step === "source"
      ? "Cada uno paga lo que consumió."
      : `Paso ${stepIndex + 1} de ${STEPS.length}`;

  const tipReadCents =
    reading && tip.kind === "fixed" ? tip.cents : 0;
  const ticketDifference =
    reading?.printedTotalCents != null
      ? reading.printedTotalCents - (subtotalCents + tipReadCents + otherChargesCents)
      : 0;

  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (step === "source") {
    const noPhotos = quota?.weeklyLimit === 0;
    const usedUp = quota != null && quota.weeklyLimit > 0 && quota.remaining === 0;
    const photoDisabled = noPhotos || usedUp || photo.kind === "reading";
    body =
      photo.kind === "reading" ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center" aria-live="polite">
          <KiboLoader variant="compact" size={48} label="Leyendo el ticket" />
          <p className="font-display text-xl font-extrabold tracking-tight">Leyendo el ticket…</p>
          <p className="text-sm text-pretty text-muted-foreground">
            Suele tardar unos segundos. Si no se puede leer, esta foto no cuenta para tu límite.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 pb-2">
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={readPhoto}
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={readPhoto}
          />
          <SourceOption
            title={noPhotos ? "Leer la foto del ticket" : "Sacar foto del ticket"}
            subtitle={
              noPhotos
                ? "Todavía no está disponible para tu cuenta."
                : "Leemos productos y precios por ti."
            }
            badge={quota && !noPhotos ? quotaLabel(quota) : null}
            icon={<CameraIcon />}
            primary
            disabled={photoDisabled}
            onClick={() => cameraRef.current?.click()}
          />
          {noPhotos ? null : (
            <SourceOption
              title="Elegir una foto"
              subtitle="Si ya la tienes en la galería. Cuenta igual."
              icon={<GalleryIcon />}
              disabled={photoDisabled}
              onClick={() => galleryRef.current?.click()}
            />
          )}
          <SourceOption
            title="Cargar productos a mano"
            subtitle={noPhotos ? "Escribes cada producto y su precio." : "Sin foto. No usa tu límite."}
            icon={<ListIcon />}
            onClick={() => goTo("items")}
          />
          {usedUp || photo.kind === "quota" ? (
            <p role="alert" className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-pretty">
              Ya usaste tus fotos de esta semana. Se renuevan el lunes. Mientras tanto puedes cargar
              los productos a mano.
            </p>
          ) : null}
          {photo.kind === "error" ? (
            <p role="alert" className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-pretty text-expense">
              {photo.message}
            </p>
          ) : null}
          {noPhotos ? null : (
            <p className="text-center text-xs text-muted-foreground">
              La foto no se guarda: solo la usamos para leer el ticket.
            </p>
          )}
        </div>
      );
    footer = null;
  } else if (step === "items") {
    body = (
      <div className="flex flex-col gap-3 pb-2">
        {reading && ticketDifference !== 0 ? (
          <p
            role="status"
            className="rounded-2xl border border-primary/40 bg-primary/15 px-4 py-3 text-sm text-pretty"
          >
            <span className="block font-semibold">
              {ticketDifference > 0
                ? `Faltan ${fmt(ticketDifference)} para el total del ticket`
                : `Sobran ${fmt(-ticketDifference)} respecto del total del ticket`}
            </span>
            El ticket dice {fmt(reading.printedTotalCents ?? 0)}. Revisa las líneas marcadas.
          </p>
        ) : null}
        <ul className="flex flex-col gap-3">
          {lines.map((line, index) => {
            const quantity = parseQuantity(line.quantity);
            const total = lineTotalCents(quantity, toCents(Number(line.unitPrice || 0)));
            return (
              <li
                key={line.id}
                className={`glass flex flex-col gap-2 rounded-card border p-3 shadow-card ${
                  line.doubtful ? "border-primary/60 bg-primary/10" : "border-border bg-surface"
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    aria-label={`Producto ${index + 1}`}
                    placeholder="Producto"
                    maxLength={80}
                    value={line.name}
                    onChange={(event) => updateLine(line.id, { name: event.target.value })}
                    className="h-11 min-w-0 flex-1 rounded-2xl border border-border bg-surface px-3 text-base text-foreground placeholder:text-muted-foreground"
                  />
                  <button
                    type="button"
                    aria-label={`Quitar ${line.name || `producto ${index + 1}`}`}
                    onClick={() => removeLine(line.id)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-muted"
                  >
                    <CloseIcon />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    aria-label={`Cantidad de ${line.name || `producto ${index + 1}`}`}
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) =>
                      updateLine(line.id, { quantity: event.target.value.replace(/[^\d.,]/g, "").slice(0, 7) })
                    }
                    className="h-11 w-16 shrink-0 rounded-2xl border border-border bg-surface px-3 text-center text-base tabular-nums"
                  />
                  <span aria-hidden className="text-muted-foreground">
                    ×
                  </span>
                  <AmountInput
                    aria-label={`Precio de ${line.name || `producto ${index + 1}`}`}
                    autoComplete="off"
                    placeholder="Precio"
                    currency={money}
                    value={line.unitPrice}
                    onValueChange={(unitPrice) => updateLine(line.id, { unitPrice })}
                    className="h-11 min-w-0 flex-1 rounded-2xl border border-border bg-surface px-3 text-right text-base tabular-nums"
                  />
                  <span className="w-24 shrink-0 text-right text-sm font-semibold tabular-nums">
                    {total > 0 ? fmt(total) : "—"}
                  </span>
                </div>
                {line.doubtful ? (
                  <p className="text-xs font-semibold">No se leyó bien. Revisa esta línea.</p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setLines((prev) => (prev.length >= 100 ? prev : [...prev, newLine()]))}
          className="self-start"
        >
          + Agregar producto
        </Button>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <p className="flex justify-between text-sm">
          <span className="text-muted-foreground">
            {inputs.length} {inputs.length === 1 ? "producto" : "productos"}
          </span>
          <span className="font-semibold tabular-nums">{fmt(subtotalCents)}</span>
        </p>
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={inputs.length === 0}
          onClick={() => goTo("people")}
        >
          Seguir: quiénes estaban
        </Button>
      </div>
    );
  } else if (step === "people") {
    const normalized = query.trim().toLowerCase().replace(/^@/, "");
    const visible = normalized
      ? friends.filter(
          (friend) =>
            friendIds.includes(friend.id) ||
            (friend.display_name ?? "").toLowerCase().includes(normalized) ||
            (friend.username ?? "").toLowerCase().includes(normalized),
        )
      : friends;
    body = (
      <div className="flex flex-col gap-3 pb-2">
        {friends.length > 3 ? (
          <input
            type="search"
            autoComplete="off"
            aria-label="Buscar amigo"
            placeholder="Buscar amigo o @usuario"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="glass h-11 w-full rounded-2xl border border-border bg-surface px-4 text-base text-foreground placeholder:text-muted-foreground"
          />
        ) : null}
        <div role="group" aria-label="Personas en el reparto" className="flex flex-wrap gap-2">
          <Chip selected disabled avatar={<YouAvatar size={28} />}>
            Tú pagaste
          </Chip>
          {visible.map((friend) => (
            <Chip
              key={friend.id}
              selected={friendIds.includes(friend.id)}
              onToggle={() => toggleFriend(friend.id)}
              avatar={
                <ProfileAvatar avatarUrl={friend.avatar_url} name={friendName(friend)} size={28} />
              }
            >
              {shortName(friendName(friend))}
            </Chip>
          ))}
        </div>
        <section aria-labelledby="ticket-guests" className="flex flex-col gap-2 pt-1">
          <h3 id="ticket-guests" className="text-sm font-semibold text-foreground">
            Sin Kibo
          </h3>
          {guests.length > 0 ? (
            <ul aria-label="Invitados sin cuenta" className="flex flex-wrap gap-2">
              {guests.map((guest) => (
                <li key={guest.id} className="max-w-full">
                  <Chip
                    selected
                    onToggle={() => toggleFriend(guest.id)}
                    avatar={<ProfileAvatar avatarUrl={null} name={guest.name} size={28} />}
                  >
                    <span className="sr-only">Quitar a </span>
                    {guest.name} ✕
                  </Chip>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex gap-2">
            <input
              type="text"
              autoComplete="off"
              enterKeyHint="done"
              aria-label="Nombre de alguien sin Kibo"
              placeholder="Escribe un nombre"
              maxLength={400}
              value={guestName}
              disabled={people.length >= 30}
              onChange={(event) => setGuestName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addGuests(guestName);
                }
              }}
              onPaste={(event) => {
                const text = event.clipboardData.getData("text");
                if (/[\n,;]/.test(text)) {
                  event.preventDefault();
                  addGuests(text);
                }
              }}
              className="glass h-11 min-w-0 flex-1 rounded-2xl border border-border bg-surface px-4 text-base text-foreground placeholder:text-muted-foreground disabled:opacity-60"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => addGuests(guestName)}
              disabled={!guestName.trim() || people.length >= 30}
            >
              Agregar
            </Button>
          </div>
          <p className="text-xs text-pretty text-muted-foreground">
            No necesitan cuenta. Puedes pegar una lista de nombres. Al guardar, te damos un link
            para cada uno con lo que te debe.
          </p>
        </section>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          {people.length} {people.length === 1 ? "persona" : "personas"} · hasta 30
        </p>
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={friendIds.length === 0}
          onClick={() => goTo("assign")}
        >
          Seguir: asignar
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => goTo("items")}>
          Volver a los productos
        </Button>
      </div>
    );
  } else if (step === "assign" && linkOpen) {
    const progress = linkView ? markedCount(linkView) : null;
    const nobody = linkView ? linkView.items.filter((item) => item.marks.length === 0) : [];
    body = (
      <div className="flex flex-col gap-3 pb-2" aria-live="polite">
        <p className="text-sm text-pretty text-muted-foreground">
          Abren el link sin Kibo, eligen su nombre y marcan lo que pidieron. Se cierra cuando
          guardas el gasto o en 7 días.
        </p>
        {linkBusy || !claimLink ? (
          <div className="flex justify-center py-6">
            <KiboLoader size={40} label="Creando el link" />
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <Button type="button" className="flex-1" onClick={() => void shareClaimLink()}>
                Compartir link
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => void copyClaimLink()}
              >
                Copiar
              </Button>
            </div>
            {progress && linkView ? (
              <div className="glass flex flex-col gap-2 rounded-card border border-border bg-surface p-4 shadow-card">
                <p className="flex items-baseline justify-between text-[0.9375rem] font-semibold">
                  <span>
                    {progress.marked} de {progress.total} ya marcaron
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">En vivo</span>
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-track" aria-hidden>
                  <div
                    className="h-full rounded-full bg-foreground transition-[width]"
                    style={{
                      width: `${progress.total > 0 ? (progress.marked / progress.total) * 100 : 0}%`,
                    }}
                  />
                </div>
                <p className="text-sm text-pretty text-muted-foreground">
                  {linkView.people
                    .filter((who) => !who.isPayer)
                    .map((who) => `${who.name}${who.marked ? " ✓" : ""}`)
                    .join(" · ")}
                </p>
              </div>
            ) : null}
            {nobody.length > 0 ? (
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold">Nadie lo marcó todavía</h3>
                <p className="text-sm text-pretty text-muted-foreground">
                  {nobody.map((item) => item.name).join(", ")}
                </p>
              </div>
            ) : null}
          </>
        )}
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <p className="text-center text-xs text-muted-foreground">
          Lo que nadie marque se reparte entre todos, o lo asignas tú.
        </p>
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={!linkView}
          onClick={bringMarks}
        >
          Seguir con lo que hay
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => setLinkOpen(false)}>
          Asignar yo
        </Button>
      </div>
    );
  } else if (step === "assign") {
    body = (
      <div className="flex flex-col gap-3 pb-2">
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={() => void openClaimLink()}
        >
          {claimLink ? "Ver quién marcó" : "Que cada uno marque lo suyo"}
        </Button>
        <div role="radiogroup" aria-label="Persona" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {people.map((id) => {
            const active = id === person;
            const consumed = breakdown?.participants.find((p) => p.participantId === id)?.consumedCents ?? 0;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPerson(id)}
                className="flex w-16 shrink-0 flex-col items-center gap-1 rounded-2xl py-1"
              >
                <span
                  className={`rounded-full ${active ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}
                >
                  {avatarOf(id, 40)}
                </span>
                <span className={`max-w-full truncate text-xs ${active ? "font-bold" : "font-semibold"}`}>
                  {nameOf(id)}
                </span>
                <span className="text-[0.6875rem] tabular-nums text-muted-foreground">{fmt(consumed)}</span>
              </button>
            );
          })}
        </div>
        <h3 className="text-sm font-semibold">{person === PAYER_ID ? "Lo tuyo" : `Lo de ${nameOf(person)}`}</h3>
        <ul className="glass divide-y divide-track overflow-hidden rounded-card border border-border bg-surface shadow-card">
          {inputs.map((line) => {
            const owners = claims[line.id] ?? {};
            const mine = owners[person] ?? 0;
            const total = lineTotalCents(line.quantity, line.unitPriceCents);
            const otherIds = Object.entries(owners)
              .filter(([id, units]) => id !== person && units > 0)
              .map(([id]) => id);
            const others = otherIds.filter((id) => id !== PAYER_ID).map(nameOf);
            const youToo = otherIds.includes(PAYER_ID);
            const claimed = unitsClaimed(owners);
            const byUnits = assignsUnits(line);
            const canShare = countsUnits(line.quantity);
            const ownerCount = Object.values(owners).filter((units) => units > 0).length;
            const hint =
              claimed === 0
                ? "Entre todos"
                : byUnits
                  ? claimed > line.quantity
                    ? `Marcaron ${claimed} de ${line.quantity}`
                    : `Quedan ${Math.max(line.quantity - claimed, 0)} de ${line.quantity}`
                  : line.shared && ownerCount > 1
                    ? `Compartido entre ${ownerCount}`
                    : otherIds.length > 0
                      ? alsoClaimedLabel(others, youToo)
                      : "Solo esta persona";
            return (
              <li key={line.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                {byUnits ? null : (
                  <input
                    type="checkbox"
                    aria-label={`${line.name} para ${nameOf(person)}`}
                    checked={mine > 0}
                    onChange={(event) => setUnits(line.id, person, event.target.checked ? 1 : 0)}
                    className="h-6 w-6 shrink-0 accent-foreground"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-semibold">
                    {canShare ? `${line.quantity} × ${line.name}` : line.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {fmt(total)} · {hint}
                  </span>
                  {canShare ? (
                    <button
                      type="button"
                      onClick={() => setLineShared(line.id, !line.shared)}
                      className="mt-0.5 rounded-sm text-xs font-semibold text-foreground underline focus-visible:ring-2 focus-visible:ring-primary/50"
                    >
                      {line.shared ? "Contar por unidades" : "Compartir entre algunos"}
                    </button>
                  ) : null}
                </span>
                {byUnits ? (
                  <Stepper
                    label={line.name}
                    value={mine}
                    max={Math.max(mine, line.quantity - claimed + mine)}
                    onChange={(units) => setUnits(line.id, person, units)}
                  />
                ) : null}
                {claimed > 0 ? (
                  <button
                    type="button"
                    onClick={() => shareWithEveryone(line.id)}
                    className="shrink-0 rounded-full px-2 py-2 text-xs font-semibold text-muted-foreground underline"
                  >
                    Entre todos
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        {unassigned.length > 0 ? (
          <p className="flex justify-between rounded-2xl bg-surface-muted px-4 py-2.5 text-sm">
            <span>
              Sin asignar: {unassigned.length} {unassigned.length === 1 ? "producto" : "productos"}
            </span>
            <span className="font-semibold tabular-nums">{fmt(unassignedCents)}</span>
          </p>
        ) : null}
        {unassigned.length > 0 ? (
          <p className="text-center text-xs text-muted-foreground">
            Lo que nadie tenga se reparte entre todos.
          </p>
        ) : null}
        <Button type="button" size="lg" className="w-full" onClick={() => goTo("tip")}>
          Seguir: propina
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => goTo("people")}>
          Volver a las personas
        </Button>
      </div>
    );
  } else {
    const preset: "none" | "10" | "15" | "fixed" =
      tip.kind === "none" ? "none" : tip.kind === "fixed" ? "fixed" : tip.basisPoints === 1500 ? "15" : "10";
    const split: "proportional" | "equal" = tip.kind === "none" ? "proportional" : tip.split;
    const tipCents = breakdown?.adjustmentsCents.find((a) => a.id === "tip")?.amountCents ?? 0;
    body = (
      <div className="flex flex-col gap-3 pb-2">
        <Segmented
          label="Propina"
          value={preset}
          onChange={(value) => {
            if (value === "none") setTip({ kind: "none" });
            else if (value === "fixed")
              setTip({ kind: "fixed", cents: toCents(Number(fixedTip || 0)), split });
            else setTip({ kind: "percent", basisPoints: value === "15" ? 1500 : 1000, split });
          }}
          options={[
            { value: "none", label: "Nada" },
            { value: "10", label: "10 %" },
            { value: "15", label: "15 %" },
            { value: "fixed", label: "Monto" },
          ]}
        />
        {tip.kind === "fixed" ? (
          <AmountInput
            aria-label="Monto de la propina"
            autoComplete="off"
            placeholder="Monto de la propina"
            currency={money}
            value={fixedTip}
            onValueChange={(value) => {
              setFixedTip(value);
              setTip({ kind: "fixed", cents: toCents(Number(value || 0)), split });
            }}
            className="h-11 w-full rounded-2xl border border-border bg-surface px-3 text-base tabular-nums"
          />
        ) : null}
        {tip.kind !== "none" ? (
          <Segmented
            label="Cómo se reparte la propina"
            value={split}
            onChange={(value) => setTip({ ...tip, split: value })}
            options={[
              { value: "proportional", label: "Según lo de cada uno" },
              { value: "equal", label: "Iguales" },
            ]}
          />
        ) : null}
        <h3 className="mt-1 text-sm font-semibold">Cada uno paga</h3>
        {result && !result.success ? (
          <p className="text-sm text-expense">{result.error}</p>
        ) : null}
        <ul className="glass divide-y divide-track overflow-hidden rounded-card border border-border bg-surface shadow-card">
          {(breakdown?.participants ?? []).map((p) => (
            <li key={p.participantId} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <span aria-hidden className="shrink-0">
                {avatarOf(p.participantId, 32)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-semibold">{nameOf(p.participantId)}</span>
                <span className="block truncate text-xs tabular-nums text-muted-foreground">
                  {fmt(p.consumedCents)}
                  {p.adjustmentsCents > 0 ? ` + ${fmt(p.adjustmentsCents)} propina y cargos` : ""}
                  {p.adjustmentsCents < 0 ? ` − ${fmt(-p.adjustmentsCents)} descuento` : ""}
                </span>
              </span>
              <span className="shrink-0 text-[0.9375rem] font-bold tabular-nums">{fmt(p.totalCents)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <p className="flex justify-between text-sm">
          <span className="text-muted-foreground">
            Productos {fmt(subtotalCents)}
            {tipCents !== 0 ? ` + propina ${fmt(tipCents)}` : ""}
            {otherChargesCents > 0 ? ` + cargos ${fmt(otherChargesCents)}` : ""}
            {otherChargesCents < 0 ? ` − descuento ${fmt(-otherChargesCents)}` : ""}
          </span>
          <span className="font-semibold tabular-nums">{fmt(breakdown?.totalCents ?? subtotalCents)}</span>
        </p>
        <Button type="button" size="lg" className="w-full" disabled={!breakdown} onClick={finish}>
          Usar este reparto
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => goTo("assign")}>
          Volver a asignar
        </Button>
      </div>
    );
  }

  return (
    <BottomSheet open={open} title={STEP_TITLES[step]} description={description} onClose={onClose} footer={footer}>
      {body}
    </BottomSheet>
  );
}

function SourceOption({
  title,
  subtitle,
  badge = null,
  icon,
  primary = false,
  disabled = false,
  onClick,
}: {
  title: string;
  subtitle: string;
  badge?: string | null;
  icon: ReactNode;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="glass flex min-h-16 w-full items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 text-left shadow-card transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-60"
    >
      <span
        aria-hidden
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
          primary && !disabled ? "bg-foreground text-primary" : "bg-surface-muted text-foreground"
        }`}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-base font-semibold text-foreground">{title}</span>
        <span className="text-sm text-pretty text-muted-foreground">{subtitle}</span>
        {badge ? (
          <span className="w-fit rounded-full bg-primary/20 px-2.5 py-0.5 text-xs font-semibold text-foreground">
            {badge}
          </span>
        ) : null}
      </span>
    </button>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

function GalleryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <circle cx="9" cy="9" r="1.5" />
      <path d="M20 15l-5-5-8 9" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-6 w-6" aria-hidden>
      <path d="M5 7h14M5 12h14M5 17h9" />
    </svg>
  );
}

function Chip({
  selected,
  disabled = false,
  onToggle,
  avatar,
  children,
}: {
  selected: boolean;
  disabled?: boolean;
  onToggle?: () => void;
  avatar: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border py-1.5 pr-3.5 pl-1.5 text-sm font-semibold transition-colors ${
        selected
          ? "border-transparent bg-primary text-primary-foreground shadow-card"
          : "border-border bg-surface-muted text-foreground hover:bg-surface"
      }`}
    >
      <span aria-hidden className="shrink-0">
        {avatar}
      </span>
      <span className="truncate">{children}</span>
    </button>
  );
}

function Stepper({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        aria-label={`Una menos de ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-lg font-semibold disabled:opacity-40"
      >
        −
      </button>
      <span aria-live="polite" className="w-6 text-center text-[0.9375rem] font-bold tabular-nums">
        {value}
      </span>
      <button
        type="button"
        aria-label={`Una más de ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-lg font-semibold disabled:opacity-40"
      >
        +
      </button>
    </span>
  );
}

function YouAvatar({ size = 28 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className="inline-flex items-center justify-center rounded-full bg-foreground font-display font-bold text-background"
    >
      Tú
    </span>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

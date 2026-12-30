"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { showToast } from "@/components/ui/Toast";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import type { ExpenseEditContext, SplitDraft } from "@/features/splits/domain/models";
import type { ItemizedDraft } from "@/features/splits/domain/itemizedPayload";
import { resolveSplitDraft } from "@/features/splits/domain/resolveSplit";
import {
  guestIdFor,
  normalizeGuestName,
  type DraftGuest,
} from "@/features/splits/domain/guests";
import {
  equalPercents,
  fromCents,
  splitEqual,
  toCents,
} from "@/features/splits/domain/splitAmount";
import {
  formatPercentInput,
  percentDraftAmounts,
  previewSplit,
  type SplitFormMode,
  type SplitPreview,
} from "@/features/splits/domain/splitPreview";
import {
  owedWithoutMyDependents,
  reassignDependents,
} from "@/features/splits/domain/dependents";
import { refreshMerchantCache } from "@/features/merchants/merchantCacheStore";
import { readOfflineSnapshot } from "@/features/offline/offlineSnapshotStore";
import {
  type OutboxItem,
  addToOutbox,
  notifyOutboxChanged,
  requestOutboxSync,
} from "@/features/offline/outbox";
import { getAccountAction } from "@/features/transactions/actions/getAccount.action";
import { listActiveAccountsAction } from "@/features/transactions/actions/listActiveAccounts.action";
import { listActiveCategoriesByTypeAction } from "@/features/transactions/actions/listActiveCategoriesByType.action";
import { listActivePaymentMethodsAction } from "@/features/transactions/actions/listActivePaymentMethods.action";
import { createTransactionAction } from "@/features/transactions/actions/createTransaction.action";
import { deleteTransactionAction } from "@/features/transactions/actions/deleteTransaction.action";
import {
  updateSharedExpenseAction,
  updateTransactionAction,
} from "@/features/transactions/actions/updateTransaction.action";
import { todayDateInputValue } from "@/features/transactions/components/formatters";
import type {
  Account,
  Category,
  PaymentMethod,
  Transaction,
  TransactionCurrency,
  TransactionFormValues,
  TransactionType,
} from "@/features/transactions/domain/models";
import { transactionFormSchema } from "@/features/transactions/schemas/transactionSchema";

type FormState = {
  type: TransactionType;
  amount: string;
  currency: TransactionCurrency;
  date: string;
  account_id: string;
  category_id: string;
  payment_method_id: string;
  merchant: string;
  description: string;
};

type SplitState = {
  enabled: boolean;
  payerConsumes: boolean;
  mode: SplitFormMode;
  /** Amigos e invitados sin cuenta ("guest:..."), en el orden en que se sumaron. */
  friendIds: string[];
  /** Nombres de los invitados sin cuenta (KIBO-182). */
  guests: DraftGuest[];
  payerAmount: string;
  friendAmounts: Record<string, string>;
  /** Solo en Porcentaje; se pasan a montos al guardar. */
  payerPercent: string;
  friendPercents: Record<string, string>;
};

/** Porcentajes iguales para quienes están en el reparto (tú primero, si consumiste). */
function equalPercentState(
  payerConsumes: boolean,
  friendIds: string[],
): Pick<SplitState, "payerPercent" | "friendPercents"> {
  const slots = (payerConsumes ? 1 : 0) + friendIds.length;
  const percents = equalPercents(slots).map(formatPercentInput);
  const offset = payerConsumes ? 1 : 0;
  return {
    payerPercent: payerConsumes ? (percents[0] ?? "") : "",
    friendPercents: Object.fromEntries(
      friendIds.map((id, index) => [id, percents[index + offset] ?? ""]),
    ),
  };
}

type FieldErrors = Partial<Record<keyof FormState | "split", string>>;

/** Quien pagó, en el borrador del reparto. */
const PAYER_KEY = "me";

/** Lo que te deben no incluye a los niños que están a tu cargo. */
function withMyDependents(preview: SplitPreview, guests: DraftGuest[]): SplitPreview {
  return {
    ...preview,
    owedCents: owedWithoutMyDependents(preview.owedCents, preview.friends, guests, PAYER_KEY),
  };
}

type UseTransactionFormOptions = {
  mode: "create" | "edit" | "edit-bill";
  transaction?: Transaction;
  friends?: FriendProfile[];
  bill?: ExpenseEditContext | null;
  shareLock?: { payerName: string } | null;
  preset?: "debt";
  initialFriendId?: string | null;
};

function toFormState(transaction?: Transaction, bill?: ExpenseEditContext | null): FormState {
  if (bill) {
    return {
      type: "EXPENSE",
      amount: String(bill.totalAmount),
      currency: bill.currency,
      date: bill.date,
      account_id: "",
      category_id: bill.categoryId ?? "",
      payment_method_id: bill.paymentMethodId ?? "",
      merchant: bill.merchant ?? "",
      description: bill.description ?? "",
    };
  }

  if (!transaction) {
    return {
      type: "EXPENSE",
      amount: "",
      currency: "BOB",
      date: todayDateInputValue(),
      account_id: "",
      category_id: "",
      payment_method_id: "",
      merchant: "",
      description: "",
    };
  }

  return {
    type: transaction.type,
    amount: String(transaction.amount),
    currency: transaction.currency,
    date: transaction.date,
    account_id: transaction.account_id ?? "",
    category_id: transaction.category_id ?? "",
    payment_method_id: transaction.payment_method_id ?? "",
    merchant: transaction.merchant ?? "",
    description: transaction.description ?? "",
  };
}

function toSplitState(
  bill?: ExpenseEditContext | null,
  preset?: "debt",
  initialFriendId?: string | null,
  friends: FriendProfile[] = [],
): SplitState {
  if (!bill) {
    const debt = preset === "debt";
    const friendIds =
      debt && initialFriendId && friends.some((friend) => friend.id === initialFriendId)
        ? [initialFriendId]
        : [];
    return {
      enabled: debt,
      payerConsumes: !debt,
      mode: "equal",
      friendIds,
      guests: [],
      payerAmount: "",
      friendAmounts: {},
      payerPercent: "",
      friendPercents: {},
    };
  }

  const people = [
    ...bill.participants,
    ...(bill.guests ?? []).map((guest) => ({
      userId: guestIdFor(guest.id),
      amount: guest.amount,
    })),
  ];
  const friendIds = people.map((item) => item.userId);
  let mode: SplitFormMode = "custom";
  if (friendIds.length > 0) {
    const equal = splitEqual(bill.totalAmount, friendIds.length, bill.payerConsumes);
    const samePayer = toCents(fromCents(equal.payerCents)) === toCents(bill.payerAmount);
    const sameFriends = people.every(
      (item, index) => toCents(item.amount) === (equal.friendCents[index] ?? -1),
    );
    if (samePayer && sameFriends) mode = "equal";
  }

  return {
    enabled: true,
    payerConsumes: bill.payerConsumes,
    mode,
    friendIds,
    guests: (bill.guests ?? []).map((guest) => ({
      id: guestIdFor(guest.id),
      name: guest.name,
    })),
    payerAmount: String(bill.payerAmount),
    friendAmounts: Object.fromEntries(
      people.map((item) => [item.userId, String(item.amount)]),
    ),
    payerPercent: "",
    friendPercents: {},
  };
}

export function useTransactionFormWithActions({
  mode,
  transaction,
  friends = [],
  bill = null,
  shareLock = null,
  preset,
  initialFriendId = null,
}: UseTransactionFormOptions) {
  const router = useRouter();
  const isDebt = preset === "debt";
  const [values, setValues] = useState<FormState>(() => toFormState(transaction, bill));
  const [split, setSplit] = useState<SplitState>(() =>
    toSplitState(bill, preset, initialFriendId, friends),
  );
  // Reparto por productos: reemplaza al reparto común y fija el monto al total del ticket.
  const [itemized, setItemizedState] = useState<ItemizedDraft | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  // Sin cuentas creadas no bloqueamos el registro; el servidor aplica la misma regla.
  const requiresAccount = mode === "create" && accounts.length > 0;

  // Carga dinámica de opciones del formulario desde el cliente.
  // Se mantiene en el cliente porque las categorías cambian según el tipo de transacción
  // seleccionado, requiriendo re-fetch reactivo. Cuentas y métodos de pago se cargan
  // junto con las categorías para mantener el estado consistente.
  useEffect(() => {
    let cancelled = false;

    async function loadOptions() {
      setLoadingOptions(true);
      setOptionsError(null);

      const [categoriesResult, paymentMethodsResult, accountsResult] =
        await Promise.all([
          listActiveCategoriesByTypeAction(values.type),
          listActivePaymentMethodsAction(),
          listActiveAccountsAction(),
        ]);

      if (cancelled) return;

      if (!categoriesResult.success) {
        setOptionsError(categoriesResult.error);
        setLoadingOptions(false);
        return;
      }

      if (!paymentMethodsResult.success) {
        setOptionsError(paymentMethodsResult.error);
        setLoadingOptions(false);
        return;
      }

      if (!accountsResult.success) {
        setOptionsError(accountsResult.error);
        setLoadingOptions(false);
        return;
      }

      setCategories(categoriesResult.data);
      setPaymentMethods(paymentMethodsResult.data);

      let nextAccounts = accountsResult.data;
      const currentAccountId = transaction?.account_id;
      if (
        currentAccountId &&
        !nextAccounts.some((account) => account.id === currentAccountId)
      ) {
        const current = await getAccountAction(currentAccountId);
        if (!cancelled && current.success) {
          nextAccounts = [current.data, ...nextAccounts];
        }
      }

      if (cancelled) return;

      setAccounts(nextAccounts);
      setValues((prev) => {
        if (prev.account_id) return prev;
        if (mode !== "create" || accountsResult.data.length === 0) return prev;
        const first = accountsResult.data[0];
        return { ...prev, account_id: first.id, currency: first.currency };
      });
      setLoadingOptions(false);
    }

    void loadOptions();

    return () => {
      cancelled = true;
    };
  }, [mode, transaction?.account_id, values.type]);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setValues((prev) => {
      if (key === "type" && value !== prev.type) {
        return { ...prev, type: value as TransactionType, category_id: "" };
      }
      return { ...prev, [key]: value };
    });
    if (key === "type" && value !== "EXPENSE") {
      setSplit((prev) => ({ ...prev, enabled: false }));
      setItemizedState(null);
    }
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError(null);
  }

  function selectAccount(accountId: string) {
    const account = accounts.find((item) => item.id === accountId);
    setValues((prev) => ({
      ...prev,
      account_id: accountId,
      currency:
        mode === "create" && account && !shareLock ? account.currency : prev.currency,
    }));
    setFieldErrors((prev) => ({ ...prev, account_id: undefined, currency: undefined }));
    setFormError(null);
  }

  function setItemized(draft: ItemizedDraft | null, totalCents = 0) {
    setItemizedState(draft);
    if (draft) {
      setValues((prev) => ({ ...prev, amount: String(fromCents(totalCents)) }));
      setSplit((prev) => ({ ...prev, enabled: false }));
    }
    setFieldErrors((prev) => ({ ...prev, split: undefined, amount: undefined }));
  }

  function updateSplit(patch: Partial<SplitState>) {
    setSplit((prev) => {
      const next = { ...prev, ...patch };
      // Al cambiar quién consume, el porcentaje vuelve a partes iguales.
      if (
        next.mode === "percent" &&
        patch.payerConsumes !== undefined &&
        patch.payerConsumes !== prev.payerConsumes
      ) {
        return { ...next, ...equalPercentState(next.payerConsumes, next.friendIds) };
      }
      return next;
    });
    setFieldErrors((prev) => ({ ...prev, split: undefined }));
    setFormError(null);
  }

  function changeSplitMode(nextMode: SplitFormMode) {
    setSplit((prev) => {
      if (nextMode === prev.mode) return prev;
      if (nextMode === "percent") {
        return {
          ...prev,
          mode: nextMode,
          ...equalPercentState(prev.payerConsumes, prev.friendIds),
        };
      }
      return { ...prev, mode: nextMode };
    });
    setFieldErrors((prev) => ({ ...prev, split: undefined }));
    setFormError(null);
  }

  function toggleFriend(id: string) {
    setSplit((prev) => {
      const removing = prev.friendIds.includes(id);
      const friendIds = removing
        ? prev.friendIds.filter((friendId) => friendId !== id)
        : [...prev.friendIds, id];
      const guests = removing ? reassignDependents(prev.guests, id, PAYER_KEY) : prev.guests;
      if (prev.mode === "percent") {
        return { ...prev, friendIds, guests, ...equalPercentState(prev.payerConsumes, friendIds) };
      }
      return { ...prev, friendIds, guests };
    });
    setFieldErrors((prev) => ({ ...prev, split: undefined }));
  }

  /** Suma invitados sin cuenta por nombre. El reparto admite hasta 30 personas. */
  function addGuests(names: string[]) {
    setSplit((prev) => {
      const taken = new Set(prev.guests.map((guest) => guest.name.toLowerCase()));
      const room = Math.max(0, 30 - prev.friendIds.length);
      const added: DraftGuest[] = [];
      for (const raw of names) {
        const name = normalizeGuestName(raw);
        if (!name || taken.has(name.toLowerCase())) continue;
        if (added.length >= room) break;
        taken.add(name.toLowerCase());
        added.push({ id: guestIdFor(crypto.randomUUID().slice(0, 8)), name });
      }
      if (added.length === 0) return prev;
      const friendIds = [...prev.friendIds, ...added.map((guest) => guest.id)];
      const next = { ...prev, enabled: true, guests: [...prev.guests, ...added], friendIds };
      if (prev.mode === "percent") {
        return { ...next, ...equalPercentState(prev.payerConsumes, friendIds) };
      }
      return next;
    });
    setFieldErrors((prev) => ({ ...prev, split: undefined }));
  }

  /** Suma un niño a cargo; al principio paga por él quien pagó. */
  function addDependent(rawName: string) {
    setSplit((prev) => {
      const name = normalizeGuestName(rawName);
      const taken = new Set(prev.guests.map((guest) => guest.name.toLowerCase()));
      if (!name || taken.has(name.toLowerCase()) || prev.friendIds.length >= 30) return prev;
      const kid: DraftGuest = {
        id: guestIdFor(crypto.randomUUID().slice(0, 8)),
        name,
        responsibleId: PAYER_KEY,
      };
      const friendIds = [...prev.friendIds, kid.id];
      const next = { ...prev, enabled: true, guests: [...prev.guests, kid], friendIds };
      if (prev.mode === "percent") {
        return { ...next, ...equalPercentState(prev.payerConsumes, friendIds) };
      }
      return next;
    });
    setFieldErrors((prev) => ({ ...prev, split: undefined }));
  }

  /** Cambia quién paga por un niño: "me", un amigo o un invitado del reparto. */
  function setDependentOwner(kidId: string, ownerId: string) {
    setSplit((prev) => ({
      ...prev,
      guests: prev.guests.map((guest) =>
        guest.id === kidId ? { ...guest, responsibleId: ownerId } : guest,
      ),
    }));
    setFieldErrors((prev) => ({ ...prev, split: undefined }));
  }

  function removeGuest(id: string) {
    setSplit((prev) => {
      const friendIds = prev.friendIds.filter((item) => item !== id);
      const friendAmounts = { ...prev.friendAmounts };
      delete friendAmounts[id];
      const next = {
        ...prev,
        guests: reassignDependents(
          prev.guests.filter((guest) => guest.id !== id),
          id,
          PAYER_KEY,
        ),
        friendIds,
        friendAmounts,
      };
      if (prev.mode === "percent") {
        return { ...next, ...equalPercentState(prev.payerConsumes, friendIds) };
      }
      return next;
    });
    setFieldErrors((prev) => ({ ...prev, split: undefined }));
  }

  function setFriendPercent(id: string, percent: string) {
    setSplit((prev) => ({
      ...prev,
      friendPercents: { ...prev.friendPercents, [id]: percent },
    }));
    setFieldErrors((prev) => ({ ...prev, split: undefined }));
  }

  function setFriendAmount(id: string, amount: string) {
    setSplit((prev) => ({
      ...prev,
      friendAmounts: { ...prev.friendAmounts, [id]: amount },
    }));
    setFieldErrors((prev) => ({ ...prev, split: undefined }));
  }

  /** Deja el movimiento en la cola del dispositivo; se sube solo al volver la señal. */
  async function saveOffline(payload: TransactionFormValues): Promise<boolean> {
    const snapshot = await readOfflineSnapshot();
    // Sin copia del inicio no se sabe de quién es la sesión: no se encola.
    if (!snapshot) return false;

    const category = categories.find((item) => item.id === payload.category_id);
    const categoryName = category?.name ?? "Sin categoría";
    const item: OutboxItem = {
      id: crypto.randomUUID(),
      userId: snapshot.userId,
      createdAt: new Date().toISOString(),
      values: payload,
      display: {
        icon: category?.icon?.trim() || (payload.type === "INCOME" ? "💰" : "📦"),
        title: payload.merchant?.trim() || categoryName,
      },
      status: "pending",
      error: null,
      attempts: 0,
    };
    if (!(await addToOutbox(item))) return false;

    notifyOutboxChanged();
    void requestOutboxSync();
    showToast(
      payload.type === "INCOME"
        ? "Sin conexión. Guardamos el ingreso y se sube solo cuando vuelva la señal."
        : "Sin conexión. Guardamos el gasto y se sube solo cuando vuelva la señal.",
    );
    router.push("/");
    return true;
  }

  function submit(): FieldErrors | null {
    setFormError(null);
    setFieldErrors({});

    const parsed = transactionFormSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && !(key in nextErrors)) {
          nextErrors[key as keyof FormState] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return nextErrors;
    }

    if (requiresAccount && !parsed.data.account_id) {
      const nextErrors = { account_id: "Selecciona una cuenta." };
      setFieldErrors(nextErrors);
      return nextErrors;
    }

    const payload: TransactionFormValues = parsed.data;
    const itemizedDraft =
      itemized && mode === "create" && payload.type === "EXPENSE" ? itemized : null;
    const splitting =
      !itemizedDraft && split.enabled && payload.type === "EXPENSE" && !shareLock;
    let draft: SplitDraft | null = null;

    if (splitting) {
      if (split.mode === "percent") {
        const preview = previewSplit({ ...split, totalAmount: payload.amount });
        if (split.friendIds.length > 0 && preview.remainingBasisPoints !== 0) {
          const nextErrors = { split: "Los porcentajes tienen que sumar 100 %." };
          setFieldErrors(nextErrors);
          return nextErrors;
        }
        const amounts = percentDraftAmounts({ ...split, totalAmount: payload.amount });
        draft = {
          payerConsumes: split.payerConsumes,
          mode: "custom",
          friendIds: split.friendIds,
          payerAmount: amounts.payerAmount,
          friendAmounts: amounts.friendAmounts,
          guests: split.guests,
        };
      } else {
        draft = {
          payerConsumes: split.payerConsumes,
          mode: split.mode === "equal" ? "equal" : "custom",
          friendIds: split.friendIds,
          payerAmount: Number(split.payerAmount || 0),
          friendAmounts: split.friendIds.map((userId) => ({
            userId,
            amount: Number(split.friendAmounts[userId] || 0),
          })),
          guests: split.guests,
        };
      }
      const resolved = resolveSplitDraft({
        totalAmount: payload.amount,
        currency: payload.currency,
        date: payload.date,
        merchant: payload.merchant,
        description: payload.description,
        categoryId: payload.category_id,
        paymentMethodId: payload.payment_method_id,
        draft,
      });
      if (!resolved.ok) {
        const nextErrors = { split: resolved.error };
        setFieldErrors(nextErrors);
        return nextErrors;
      }
    }

    // Sin señal solo se puede dejar en espera un movimiento nuevo y sin dividir.
    const canQueueOffline = mode === "create" && !draft && !itemizedDraft;

    startTransition(async () => {
      if (!navigator.onLine && canQueueOffline && (await saveOffline(payload))) return;

      let result: Awaited<ReturnType<typeof createTransactionAction>>;
      try {
        result =
          mode === "create"
            ? await createTransactionAction(payload, draft, itemizedDraft)
            : mode === "edit-bill" && bill
              ? await updateSharedExpenseAction(bill.expenseId, payload, draft!)
              : await updateTransactionAction(transaction!.id, payload, draft);
      } catch {
        // Solo si de verdad no hay red: con red, el pedido pudo haberse guardado.
        if (!navigator.onLine && canQueueOffline && (await saveOffline(payload))) return;
        setFormError(
          navigator.onLine
            ? "No se pudo guardar. Intenta de nuevo."
            : draft || itemizedDraft
              ? "Para dividir un gasto necesitas conexión. Intenta de nuevo cuando vuelva la señal."
              : "No hay conexión. Intenta de nuevo cuando vuelva la señal.",
        );
        return;
      }

      if (!result.success) {
        setFormError(result.error);
        return;
      }

      // KIBO-64: la lista de comercios del teléfono se actualiza en segundo plano.
      if (payload.type === "EXPENSE" && payload.merchant?.trim()) {
        void refreshMerchantCache();
      }

      const createdId = mode === "create" ? result.data.id : null;
      const savedMessage =
        mode !== "create"
          ? "Cambios guardados"
          : isDebt
            ? "Deuda guardada"
            : payload.type === "INCOME"
              ? "Ingreso guardado"
              : "Gasto guardado";

      if (createdId) {
        showToast(savedMessage, {
          label: "Deshacer",
          onClick: async () => {
            const deleted = await deleteTransactionAction(createdId);
            showToast(deleted.success ? "Deshecho" : "No se pudo deshacer");
            router.refresh();
          },
        });
      } else {
        showToast(savedMessage);
      }

      const guestExpenseId =
        "guestExpenseId" in result.data ? result.data.guestExpenseId : undefined;
      if (guestExpenseId) {
        router.push(`/friends/expenses/${guestExpenseId}`);
      } else if (result.data.id && !isDebt) {
        router.push(mode === "create" ? "/" : `/transactions/${result.data.id}`);
      } else {
        router.push("/friends");
      }
      router.refresh();
    });
    return null;
  }

  return {
    values,
    updateField,
    selectAccount,
    split,
    splitPreview: withMyDependents(
      previewSplit({ ...split, totalAmount: Number(values.amount) }),
      split.guests,
    ),
    updateSplit,
    changeSplitMode,
    toggleFriend,
    addGuests,
    addDependent,
    setDependentOwner,
    removeGuest,
    setFriendAmount,
    setFriendPercent,
    friends,
    fieldErrors,
    formError,
    accounts,
    categories,
    paymentMethods,
    loadingOptions,
    optionsError,
    loading: isPending,
    submit,
    requiresAccount,
    amountLocked: Boolean(shareLock) || Boolean(bill?.amountsLocked) || Boolean(itemized),
    itemized,
    setItemized,
    typeLocked: Boolean(shareLock) || Boolean(bill) || isDebt,
    shareLock,
    showSplit: values.type === "EXPENSE" && !shareLock,
    splitRequired: Boolean(bill) || isDebt,
    isDebt,
  };
}

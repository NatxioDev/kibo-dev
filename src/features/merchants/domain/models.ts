/** Señales de un comercio del usuario, tal como las devuelve la base. */
export type MerchantSignal = {
  /** Nombre normalizado: minúsculas, espacios simples y sin tildes. */
  key: string;
  /** La última forma en que el usuario lo escribió. */
  displayName: string;
  uses: number;
  /** Fecha del último gasto con este comercio (YYYY-MM-DD). */
  lastUsedAt: string;
  /** Meses distintos con uso en los últimos 6. */
  activeMonths: number;
  uses90d: number;
  /** Gastos del usuario en total, para saber si tiene historial suficiente. */
  totalExpenses: number;
};

export type MerchantOption = {
  key: string;
  name: string;
  uses: number;
};

export type MerchantSuggestions = {
  /** Chips "Frecuentes" (vacío si no hay historial suficiente). */
  frequent: MerchantOption[];
  /** Comercios para autocompletar, del más relevante al menos relevante. */
  known: MerchantOption[];
};

/** Lo que recibe el cliente: incluye de quién es, para no mezclar cuentas en el teléfono. */
export type UserMerchantSuggestions = MerchantSuggestions & { userId: string };

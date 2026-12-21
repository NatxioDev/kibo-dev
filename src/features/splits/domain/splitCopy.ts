/** Nombre corto para filas apretadas: "Ana Rojas" → "Ana"; "@leo" se queda igual. */
export function shortName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.startsWith("@")) return trimmed;
  return trimmed.split(/\s+/)[0] || trimmed;
}

/** "Con Ana", "Con Ana y Leo", "Con Ana, Leo y 2 más". */
export function splitPeopleLabel(names: string[]): string {
  const short = names.map(shortName);
  if (short.length === 0) return "";
  if (short.length === 1) return `Con ${short[0]}`;
  if (short.length === 2) return `Con ${short[0]} y ${short[1]}`;
  return `Con ${short[0]}, ${short[1]} y ${short.length - 2} más`;
}

/** "Ana te debe Bs 80,00" o "Te deben Bs 160,00". */
export function splitOwedLabel(names: string[], amountLabel: string): string {
  if (names.length === 1) return `${shortName(names[0])} te debe ${amountLabel}`;
  return `Te deben ${amountLabel}`;
}

/** Texto del botón de guardar cuando el gasto se divide. */
export function splitSubmitLabel(friendCount: number, amountLabel: string): string {
  return friendCount === 1
    ? `Guardar · te debe ${amountLabel}`
    : `Guardar · te deben ${amountLabel}`;
}

/** "También Ana", "También Ana y Leo", "También tú", "También Ana y tú". */
export function alsoClaimedLabel(names: string[], youToo: boolean): string {
  const all = youToo ? [...names, "tú"] : names;
  if (all.length <= 1) return `También ${all[0] ?? ""}`.trim();
  return `También ${all.slice(0, -1).join(", ")} y ${all[all.length - 1]}`;
}

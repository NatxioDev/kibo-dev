"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ProfileAvatar } from "@/features/profile/components/ProfileAvatar";
import type { DraftGuest } from "@/features/splits/domain/guests";

type DependentsSectionProps = {
  /** Niños a cargo (invitados con responsibleId). */
  kids: DraftGuest[];
  /** Quiénes pueden pagar por un niño: "me" (Tú), amigos e invitados del reparto. */
  owners: { id: string; name: string }[];
  onAdd: (name: string) => void;
  onRemove: (id: string) => void;
  onOwnerChange: (kidId: string, ownerId: string) => void;
  /** No se puede sumar a nadie más (30 personas). */
  full?: boolean;
  disabled?: boolean;
};

/**
 * Niños a cargo de un adulto: consumen como uno más, pero su parte se suma a
 * la de quien paga por ellos. No reciben link ni deuda propia.
 */
export function DependentsSection({
  kids,
  owners,
  onAdd,
  onRemove,
  onOwnerChange,
  full = false,
  disabled = false,
}: DependentsSectionProps) {
  const [name, setName] = useState("");

  function add() {
    if (!name.trim()) return;
    onAdd(name);
    setName("");
  }

  return (
    <section aria-labelledby="split-kids" className="flex flex-col gap-3">
      <h3 id="split-kids" className="text-sm font-semibold text-foreground">
        Niños a cargo
      </h3>
      {kids.length > 0 ? (
        <ul aria-label="Niños a cargo" className="flex flex-col gap-2">
          {kids.map((kid) => (
            <li
              key={kid.id}
              className="glass flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-surface py-2 pr-2 pl-3"
            >
              <span aria-hidden className="shrink-0">
                <ProfileAvatar avatarUrl={null} name={kid.name} size={28} />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                {kid.name}
              </span>
              <label className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                Paga
                <select
                  value={kid.responsibleId ?? "me"}
                  disabled={disabled}
                  aria-label={`Quién paga por ${kid.name}`}
                  onChange={(event) => onOwnerChange(kid.id, event.target.value)}
                  className="h-11 max-w-32 rounded-xl border border-border bg-surface-muted px-2 text-sm font-semibold text-foreground disabled:opacity-60"
                >
                  {owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => onRemove(kid.id)}
                disabled={disabled}
                aria-label={`Quitar a ${kid.name}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-muted disabled:opacity-60"
              >
                <span aria-hidden>✕</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex gap-2">
        <input
          type="text"
          autoComplete="off"
          enterKeyHint="done"
          aria-label="Nombre del niño"
          placeholder="Nombre del niño"
          maxLength={40}
          value={name}
          disabled={disabled || full}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            // El formulario del gasto envuelve la hoja: Enter no lo envía.
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
          className="glass h-11 min-w-0 flex-1 rounded-2xl border border-border bg-surface px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary/40 disabled:opacity-60"
        />
        <Button
          type="button"
          variant="secondary"
          onClick={add}
          disabled={disabled || full || !name.trim()}
        >
          Agregar
        </Button>
      </div>
      <p className="text-xs text-pretty text-muted-foreground">
        Consumen como uno más, pero su parte se suma a la del adulto que elijas. No reciben link
        ni deben nada.
      </p>
    </section>
  );
}

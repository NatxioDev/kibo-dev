"use client";

import { type KeyboardEvent, useId, useState } from "react";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { inputClassName } from "@/components/ui/Field";
import type { MerchantOption } from "@/features/merchants/domain/models";
import {
  filterMerchants,
  normalizeMerchant,
} from "@/features/merchants/domain/rankMerchants";

type MerchantFieldProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  frequent: MerchantOption[];
  known: MerchantOption[];
  disabled?: boolean;
  maxLength?: number;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
};

/** Mueve la opción activa con las flechas, dando la vuelta en los extremos. */
export function moveActiveIndex(current: number, count: number, step: 1 | -1): number {
  if (count <= 0) return -1;
  if (current < 0) return step === 1 ? 0 : count - 1;
  return (current + step + count) % count;
}

function usesLabel(uses: number): string {
  return uses === 1 ? "1 vez" : `${uses} veces`;
}

/**
 * Campo de comercio con chips de frecuentes debajo y sugerencias mientras se
 * escribe (combobox accesible). Lo escrito sigue valiendo aunque no esté en la
 * lista. Sin historial no muestra nada extra.
 */
export function MerchantField({
  id,
  value,
  onChange,
  frequent,
  known,
  disabled = false,
  maxLength,
  placeholder,
  invalid = false,
  describedBy,
}: MerchantFieldProps) {
  const listId = useId();
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const matches = filterMerchants(known, value);
  const listOpen = focused && !dismissed && !disabled && matches.length > 0;
  const current = normalizeMerchant(value);
  const activeId = listOpen && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined;

  function type(next: string) {
    onChange(next);
    setDismissed(false);
    setActiveIndex(-1);
  }

  function pick(option: MerchantOption) {
    onChange(option.name);
    setDismissed(true);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (matches.length === 0) return;
      event.preventDefault();
      setDismissed(false);
      setActiveIndex((index) =>
        moveActiveIndex(index, matches.length, event.key === "ArrowDown" ? 1 : -1),
      );
      return;
    }
    if (event.key === "Enter" && listOpen && activeIndex >= 0) {
      const option = matches[activeIndex];
      if (option) {
        event.preventDefault();
        pick(option);
      }
      return;
    }
    if (event.key === "Escape" && listOpen) {
      event.preventDefault();
      setDismissed(true);
      setActiveIndex(-1);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        id={id}
        name={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={listOpen}
        aria-controls={listId}
        aria-activedescendant={activeId}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        maxLength={maxLength}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => type(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        className={inputClassName}
      />

      <ul
        id={listId}
        role="listbox"
        aria-label="Sugerencias de comercio"
        hidden={!listOpen}
        className="glass flex flex-col rounded-2xl border border-border bg-surface p-1 shadow-card"
      >
        {listOpen
          ? matches.map((option, index) => (
              <li
                key={option.key}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                // mousedown para elegir antes de que el input pierda el foco.
                onMouseDown={(event) => {
                  event.preventDefault();
                  pick(option);
                }}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-[0.9375rem] font-medium text-foreground ${
                  index === activeIndex ? "bg-surface-muted" : "hover:bg-surface-muted"
                }`}
              >
                <span className="min-w-0 flex-1 truncate">{option.name}</span>
                <span className="shrink-0 text-sm text-muted-foreground">
                  {usesLabel(option.uses)}
                </span>
              </li>
            ))
          : null}
      </ul>

      {!listOpen && frequent.length > 0 ? (
        <div className="flex flex-col gap-2 pt-1">
          <span className="px-1 text-xs font-semibold text-muted-foreground">Frecuentes</span>
          <div role="group" aria-label="Comercios frecuentes" className="flex flex-wrap gap-2">
            {frequent.map((option) => {
              const selected = normalizeMerchant(option.name) === current;
              return (
                <ChoiceChip
                  key={option.key}
                  selected={selected}
                  disabled={disabled}
                  onSelect={() => type(selected ? "" : option.name)}
                  className="min-h-11 max-w-full px-4 text-sm"
                >
                  {option.name}
                </ChoiceChip>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

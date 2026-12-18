"use client";

import { useState, type ComponentProps } from "react";
import { inputClassName } from "@/components/ui/Field";

type PasswordInputProps = Omit<ComponentProps<"input">, "type" | "className">;

export function PasswordInput(props: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        className={`${inputClassName} pr-24`}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        className="absolute inset-y-0 right-2 my-auto h-9 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-surface-muted hover:text-foreground"
        aria-pressed={visible}
        aria-controls={props.id}
      >
        {visible ? "Ocultar" : "Mostrar"}
      </button>
    </div>
  );
}

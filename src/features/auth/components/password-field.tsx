"use client";

import { useEffect, useId, useState, type ComponentProps } from "react";

import { fieldClass } from "./auth-shell";

export function PasswordField({ label, ...props }: { label: string } & Omit<ComponentProps<"input">, "id" | "type" | "className">) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  // Next.js keeps visited pages alive but hidden; cleanup runs then, so Back never shows a password in plain text.
  useEffect(() => () => setVisible(false), []);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-medium">{label}</label>
      <div className="relative">
        <input {...props} id={id} type={visible ? "text" : "password"} className={`${fieldClass} pr-18`} />
        <button
          type="button"
          aria-controls={id}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          onClick={() => setVisible(!visible)}
          className="absolute inset-y-0 right-0 min-w-16 rounded-lg px-3 font-medium text-primary hover:underline"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

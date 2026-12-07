"use client";

import { useState, type ReactNode } from "react";

interface UnderTheHoodToggleProps {
  children: ReactNode;
  label?: string;
}

export function UnderTheHoodToggle({
  children,
  label = "Under the hood",
}: UnderTheHoodToggleProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/90 p-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between text-left text-xs font-semibold uppercase tracking-wider text-slate-600 hover:text-slate-900"
      >
        <span>{label}</span>
        <span>{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 overflow-x-auto">
          {children}
        </div>
      )}
    </div>
  );
}
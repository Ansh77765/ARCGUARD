"use client";

import { CheckCircle2, XCircle, Info } from "lucide-react";
import { useToasts } from "./use-toast";
import { cn } from "@/lib/utils";

export function Toaster() {
  const toasts = useToasts();

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex w-full max-w-sm animate-fade-up items-start gap-3 rounded-xl border bg-white p-3.5 shadow-card",
            t.variant === "success" && "border-arc-200",
            t.variant === "error" && "border-red-200"
          )}
        >
          {t.variant === "success" && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-arc-600" />}
          {t.variant === "error" && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />}
          {(!t.variant || t.variant === "default") && (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
          )}
          <div>
            <p className="text-sm font-medium text-ink-900">{t.title}</p>
            {t.description && <p className="mt-0.5 text-xs text-ink-500">{t.description}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

"use client";

import {
  Briefcase,
  Wallet,
  ShoppingBag,
  Receipt,
  Home,
  Gift,
  Building2,
  RotateCcw,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";
import type { Category } from "@/lib/types";
import { CATEGORIES } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<Category, LucideIcon> = {
  freelance: Briefcase,
  salary: Wallet,
  shopping: ShoppingBag,
  bills: Receipt,
  rent: Home,
  gift: Gift,
  business: Building2,
  refund: RotateCcw,
  other: MoreHorizontal,
};

export function CategoryPicker({
  value,
  onChange,
}: {
  value: Category | null;
  onChange: (c: Category | null) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {CATEGORIES.map((c) => {
        const Icon = ICONS[c.value];
        const active = value === c.value;
        return (
          <button
            key={c.value}
            type="button"
            onClick={() => onChange(active ? null : c.value)}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-medium transition-colors",
              active
                ? "border-ink-900 bg-ink-900 text-white"
                : "border-ink-200 bg-white text-ink-600 hover:bg-ink-50"
            )}
          >
            <Icon className="h-4 w-4" />
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

export function CategoryIcon({ category, className }: { category: string | null; className?: string }) {
  const Icon = ICONS[(category as Category) || "other"] ?? MoreHorizontal;
  return <Icon className={className} />;
}

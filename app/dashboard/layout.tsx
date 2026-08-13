"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Send,
  QrCode,
  Inbox,
  History,
  Users,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { shortAddress } from "@/lib/chain";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/send", label: "Send", icon: Send },
  { href: "/dashboard/receive", label: "Receive", icon: QrCode },
  { href: "/dashboard/requests", label: "Requests", icon: Inbox },
  { href: "/dashboard/history", label: "History", icon: History },
  { href: "/dashboard/contacts", label: "Contacts", icon: Users },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { wallet, loading } = useWallet();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    if (!loading && !wallet) router.replace("/");
  }, [loading, wallet, router]);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-ink-400">Loading…</div>;
  }
  if (!wallet) return null;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-ink-100 bg-surface/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-900">
              <ShieldCheck className="h-4 w-4 text-arc-400" />
            </div>
            <span className="font-display text-base font-semibold text-ink-900">ArcGuard</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    active ? "bg-ink-900 text-white" : "text-ink-500 hover:bg-ink-50 hover:text-ink-800"
                  )}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="rounded-full border border-ink-200 bg-white px-3 py-1.5 font-mono text-xs text-ink-600">
            {shortAddress(wallet.address)}
          </div>
        </div>
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-ink-100 px-4 py-2 md:hidden">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium",
                  active ? "bg-ink-900 text-white" : "text-ink-500"
                )}
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}

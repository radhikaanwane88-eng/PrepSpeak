"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Calculator,
  GitCompare,
  Lock,
  LogOut,
  MessageSquare,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { secureFetch } from "@/lib/utils";
import { Badge } from "@/components/ui";
import { CommandPalette } from "@/components/ui/CommandPalette";

const NAV_ITEMS = [
  { href: "/recruiter", label: "Live Command Center", icon: Activity },
  { href: "/recruiter/questions", label: "Question Bank (CRUD)", icon: BookOpen },
  { href: "/recruiter/compare", label: "Compare (2–3)", icon: GitCompare },
  { href: "/recruiter/analytics", label: "Analytics & Fairness", icon: BarChart3 },
  { href: "/recruiter/roi", label: "ROI Calculator", icon: Calculator },
  { href: "/recruiter/ask", label: "Ask Your Data", icon: MessageSquare },
  { href: "/recruiter/audit", label: "Audit Log", icon: Lock },
  { href: "/recruiter/settings", label: "Retention & Roles", icon: Settings },
];

export function RecruiterShell({
  children,
  user,
  demoMode,
}: {
  children: React.ReactNode;
  user?: { name: string; email: string; role: string } | null;
  demoMode?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  const handleLogout = async () => {
    await secureFetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="surface flex w-full shrink-0 flex-col border-b lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between px-4 lg:justify-start lg:gap-2.5">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-indigo-600 text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>HireSense AI</span>
          </Link>
          {demoMode && <Badge tone="accent">DEMO</Badge>}
        </div>
        <div className="hidden px-3 lg:block">
          <p className="surface-subtle rounded-lg px-2.5 py-1.5 text-[11px] text-[var(--fg-muted)]">
            Press <kbd className="rounded border border-[var(--border)] px-1 font-mono text-[10px]">Ctrl+K</kbd> to jump
          </p>
        </div>
        <nav aria-label="Recruiter navigation" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:py-4">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/recruiter"
                ? pathname === "/recruiter"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-teal-500/15 text-teal-700 dark:text-teal-300"
                    : "text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="hidden border-t border-[var(--border)] p-4 lg:block">
          {user && (
            <div className="mb-3">
              <p className="truncate text-sm font-medium text-[var(--fg)]">{user.name}</p>
              <p className="truncate text-xs text-[var(--fg-muted)]">{user.email}</p>
              <Badge tone="indigo" className="mt-1.5 uppercase">
                {user.role}
              </Badge>
            </div>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="surface-subtle flex h-9 w-9 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="surface-subtle flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </aside>
      <CommandPalette />
      <main className="flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}

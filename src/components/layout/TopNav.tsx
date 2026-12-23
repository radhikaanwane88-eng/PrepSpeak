"use client";

import React from "react";
import Link from "next/link";
import { Moon, ShieldCheck, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";

export function TopNav() {
  const { theme, toggleTheme } = useTheme();
  return (
    <header className="glass sticky top-0 z-50 border-x-0 border-t-0">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-indigo-600 text-white shadow">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-base text-[var(--fg)]">HireSense AI</span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-2 sm:gap-3">
          <Link href="/interview/pipeline" className="hidden rounded-lg bg-teal-500/12 px-2.5 py-1.5 text-xs font-semibold text-teal-600 dark:text-teal-300 md:inline">
            5-Step Interview
          </Link>
          <Link href="/portal" className="hidden text-sm text-[var(--fg-muted)] hover:text-[var(--fg)] lg:inline">
            Practice Studio
          </Link>
          <Link href="/recruiter/questions" className="hidden text-sm text-[var(--fg-muted)] hover:text-[var(--fg)] lg:inline">
            Question Bank
          </Link>
          <Link href="/privacy" className="hidden text-sm text-[var(--fg-muted)] hover:text-[var(--fg)] sm:inline">
            Privacy
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="surface flex h-9 w-9 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:text-[var(--fg)]"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link
            href="/login/interviewer"
            className="surface rounded-xl px-3 py-2 text-xs font-semibold text-[var(--fg)] transition hover:bg-[var(--bg-subtle)]"
          >
            Interviewer Login
          </Link>
          <Link
            href="/login/company"
            className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            Company Login
          </Link>
        </nav>
      </div>
    </header>
  );
}

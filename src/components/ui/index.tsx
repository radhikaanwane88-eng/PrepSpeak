"use client";

import React from "react";
import { cn } from "@/lib/utils";
import type { RiskLevel } from "@/lib/store/types";

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("surface rounded-2xl p-5 shadow-sm transition-colors", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "accent" | "ok" | "warn" | "danger" | "indigo";
  className?: string;
}) {
  const styles = {
    neutral: "bg-[var(--bg-subtle)] text-[var(--fg-muted)] border-[var(--border)]",
    accent: "bg-teal-500/12 text-teal-600 dark:text-teal-300 border-teal-500/30",
    ok: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    warn: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
    danger: "bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/30",
    indigo: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  const tone = level === "HIGH" ? "danger" : level === "MEDIUM" ? "warn" : "ok";
  return <Badge tone={tone}>{level} RISK</Badge>;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const variants = {
    primary:
      "bg-teal-600 text-white hover:bg-teal-500 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 shadow-sm",
    secondary:
      "surface text-[var(--fg)] hover:bg-[var(--bg-subtle)]",
    ghost:
      "bg-transparent text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg-subtle)]",
    danger:
      "bg-red-600 text-white hover:bg-red-500",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-lg",
    md: "px-4 py-2 text-sm rounded-xl",
    lg: "px-6 py-3 text-sm rounded-xl",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-xl bg-[var(--bg-subtle)]", className)}
    />
  );
}

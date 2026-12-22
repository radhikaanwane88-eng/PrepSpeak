"use client";

import React from "react";
import { motion } from "framer-motion";
import type { RiskLevel } from "@/lib/store/types";

export function RiskMeter({
  score,
  level,
  compact = false,
}: {
  score: number;
  level: RiskLevel;
  compact?: boolean;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, score)) * 100);
  const color =
    level === "HIGH"
      ? "bg-red-500"
      : level === "MEDIUM"
        ? "bg-amber-500"
        : "bg-emerald-500";
  const textColor =
    level === "HIGH"
      ? "text-red-500"
      : level === "MEDIUM"
        ? "text-amber-500"
        : "text-emerald-500";

  return (
    <div className="w-full" aria-label={`Proctoring risk meter: ${pct}% ${level}`}>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-[var(--fg-muted)]">
          {compact ? "Risk" : "Proctoring Risk (needs human review)"}
        </span>
        <span className={`font-mono font-semibold ${textColor}`}>
          {pct}% · {level}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(3, pct)}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className={`h-full rounded-full ${color}`}
        />
      </div>
      {!compact && (
        <p className="mt-1.5 text-[11px] text-[var(--fg-muted)]">
          Flags need human review · probabilistic time-decayed signal · never auto-rejects
        </p>
      )}
    </div>
  );
}

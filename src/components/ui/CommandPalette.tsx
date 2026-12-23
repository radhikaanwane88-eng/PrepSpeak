"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  BookOpen,
  Calculator,
  GitCompare,
  Lock,
  MessageSquare,
  Search,
  Settings,
  X,
} from "lucide-react";

const COMMANDS = [
  { href: "/interview/pipeline", label: "5-Step Live Interview Arena", hint: "Cam → Aptitude → Tech → HR → Gmail", icon: Activity },
  { href: "/recruiter", label: "Live Command Center", hint: "Real-time SSE dashboard", icon: Activity },
  { href: "/recruiter/questions", label: "Company Question Bank", hint: "Add, edit & delete round questions", icon: BookOpen },
  { href: "/portal", label: "Candidate Practice Studio", hint: "Resume scan, JD match & 3D modes", icon: Activity },
  { href: "/recruiter/compare", label: "Compare Candidates (2–3)", hint: "Overlaid skill radar", icon: GitCompare },
  { href: "/recruiter/analytics", label: "Analytics & Bias Calibration", hint: "EN vs HI & fairness drift", icon: BarChart3 },
  { href: "/recruiter/roi", label: "ROI Calculator", hint: "Estimate hiring impact", icon: Calculator },
  { href: "/recruiter/ask", label: "Ask Your Data", hint: "Grounded natural-language chat", icon: MessageSquare },
  { href: "/recruiter/audit", label: "Immutable Audit Log", hint: "SHA-256 hash chain", icon: Lock },
  { href: "/recruiter/settings", label: "Retention & Privacy Settings", hint: "Admin policy & deletions", icon: Settings },
  { href: "/privacy", label: "Public Data-Deletion Portal", hint: "Candidate privacy rights", icon: Settings },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filtered = COMMANDS.filter(
    (c) =>
      c.label.toLowerCase().includes(query.toLowerCase()) ||
      c.hint.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/60 px-4 pt-24 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="surface w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl"
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--fg-muted)]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to page or action... (Esc to close)"
                className="flex-1 bg-transparent text-sm text-[var(--fg)] outline-none placeholder:text-[var(--fg-muted)]"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close command palette"
                className="rounded p-1 text-[var(--fg-muted)] hover:text-[var(--fg)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="p-4 text-center text-xs text-[var(--fg-muted)]">No matching commands.</p>
              ) : (
                filtered.map((cmd) => {
                  const Icon = cmd.icon;
                  return (
                    <button
                      key={cmd.href}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setQuery("");
                        router.push(cmd.href);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--bg-subtle)]"
                    >
                      <Icon className="h-4 w-4 text-[var(--accent)]" />
                      <div>
                        <p className="text-sm font-medium text-[var(--fg)]">{cmd.label}</p>
                        <p className="text-[11px] text-[var(--fg-muted)]">{cmd.hint}</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

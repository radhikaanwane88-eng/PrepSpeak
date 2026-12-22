"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "success" | "warning" | "error" | "info";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  kind: ToastKind;
}

const ToastContext = createContext<{
  toast: (title: string, description?: string, kind?: ToastKind) => void;
}>({
  toast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (title: string, description?: string, kind: ToastKind = "info") => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setItems((prev) => [...prev.slice(-3), { id, title, description, kind }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        <AnimatePresence>
          {items.map((item) => {
            const Icon =
              item.kind === "success"
                ? CheckCircle2
                : item.kind === "warning" || item.kind === "error"
                  ? AlertTriangle
                  : Info;
            const ring =
              item.kind === "success"
                ? "border-emerald-500/40"
                : item.kind === "warning"
                  ? "border-amber-500/40"
                  : item.kind === "error"
                    ? "border-red-500/40"
                    : "border-teal-500/40";
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                className={`pointer-events-auto glass flex items-start gap-3 rounded-xl border ${ring} p-3.5 shadow-xl`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--fg)]">{item.title}</p>
                  {item.description && (
                    <p className="mt-0.5 text-xs text-[var(--fg-muted)]">{item.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Dismiss notification"
                  className="rounded p-0.5 text-[var(--fg-muted)] hover:text-[var(--fg)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

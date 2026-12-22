"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MessageSquare, Send } from "lucide-react";
import { RecruiterShell } from "@/components/layout/RecruiterShell";
import { Badge, Button, Card } from "@/components/ui";
import { secureFetch } from "@/lib/utils";

interface ChatMsg {
  role: "user" | "assistant";
  text: string;
  citations?: Array<{ candidateId: string; label: string; score?: number }>;
}

const SUGGESTIONS = [
  "Who are the top scoring candidates?",
  "Which candidates have elevated risk flags needing review?",
  "Show Hindi interviews and results",
  "Summarize fairness delta and accommodations",
];

export default function AskDataPage() {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [loading, setLoading] = useState(false);

  const ask = async (q: string) => {
    if (!q.trim()) return;
    setLoading(true);
    setMessages((m) => [...m, { role: "user", text: q }]);
    setQuery("");
    try {
      const res = await secureFetch("/api/recruiter/ask", {
        method: "POST",
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          text: res.ok ? data.answer : data.error || "Sign in first to query org data.",
          citations: data.citations,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <RecruiterShell demoMode>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[var(--fg)]">
            <MessageSquare className="h-6 w-6 text-[var(--accent)]" /> Ask Your Data
          </h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Natural-language queries grounded strictly in your org&apos;s interview records, rubric scores, and proctoring flags.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => ask(s)}
              className="surface-subtle rounded-full px-3 py-1.5 text-xs text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              {s}
            </button>
          ))}
        </div>

        <Card className="flex min-h-[380px] flex-col justify-between gap-4">
          <div className="space-y-3 overflow-y-auto">
            {messages.length === 0 && (
              <p className="text-sm text-[var(--fg-muted)]">
                Ask a question above to inspect candidate rankings, risk alerts, Hindi interviews, or fairness checks.
              </p>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-xl p-3.5 text-sm ${
                  m.role === "user"
                    ? "ml-auto max-w-lg bg-teal-600 text-white"
                    : "surface-subtle max-w-2xl text-[var(--fg)]"
                }`}
              >
                <p>{m.text}</p>
                {m.citations && m.citations.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.citations.map((c) => (
                      <Link key={c.candidateId} href={`/recruiter/candidates/${c.candidateId}`}>
                        <Badge tone="accent">{c.label}</Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(query);
            }}
            className="flex gap-2"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask about candidates, risks, skills, or fairness..."
              className="surface-subtle flex-1 rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
            />
            <Button type="submit" disabled={loading || !query.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </Card>
      </div>
    </RecruiterShell>
  );
}

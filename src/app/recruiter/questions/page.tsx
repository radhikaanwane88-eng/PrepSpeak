"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { RecruiterShell } from "@/components/layout/RecruiterShell";
import { Badge, Button, Card } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";
import type { CustomQuestion, InterviewRound } from "@/lib/store/types";

const ROUND_LABELS: Record<InterviewRound, string> = {
  intro_hr: "Introduction & HR",
  resume_based: "Resume-based",
  technical: "Technical",
  coding: "Problem-solving / Coding",
  final_hr: "Final HR / Behavioural",
};

export default function CompanyQuestionsPage() {
  const { toast } = useToast();
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [questions, setQuestions] = useState<CustomQuestion[]>([]);
  const [filterRound, setFilterRound] = useState<string>("all");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [round, setRound] = useState<InterviewRound>("technical");
  const [skill, setSkill] = useState("System Design");
  const [difficulty, setDifficulty] = useState(3);
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [prompt, setPrompt] = useState("");
  const [keywords, setKeywords] = useState("latency, scale, tradeoff");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const sess = await fetch("/api/auth/session").then((r) => r.json());
    if (sess.authenticated) setUser(sess.user);
    const res = await fetch("/api/questions");
    const data = await res.json();
    setQuestions(data.questions || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      round,
      skill,
      difficulty,
      language,
      prompt,
      expectedKeywords: keywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
      active: true,
    };
    try {
      const url = editingId ? `/api/questions/${editingId}` : "/api/questions";
      const method = editingId ? "PATCH" : "POST";
      const res = await secureFetch(url, { method, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) {
        toast("Save failed", data.error || "Sign in as Company Admin or Recruiter.", "error");
        return;
      }
      toast(
        editingId ? "Question updated" : "Question added",
        `Saved to ${ROUND_LABELS[round]} & audited.`,
        "success"
      );
      setEditingId(null);
      setPrompt("");
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await secureFetch(`/api/questions/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Question removed", "Deleted from active interview bank.", "info");
      load();
    } else {
      toast("Delete denied", "Requires Company Admin or Recruiter login.", "error");
    }
  };

  const toggleActive = async (q: CustomQuestion) => {
    const res = await secureFetch(`/api/questions/${q.id}`, {
      method: "PATCH",
      body: JSON.stringify({ active: !q.active }),
    });
    if (res.ok) load();
  };

  const visible =
    filterRound === "all" ? questions : questions.filter((q) => q.round === filterRound);

  return (
    <RecruiterShell user={user} demoMode>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <Badge tone="indigo" className="mb-2">Company Question Manager</Badge>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[var(--fg)]">
            <BookOpen className="h-6 w-6 text-[var(--accent)]" /> Update Interview Questions
          </h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Customize questions across all 5 interview rounds in English or Hindi. Changes apply immediately to live AI &amp; Gemini interviews.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
              <Plus className="h-4 w-4 text-[var(--accent)]" />
              {editingId ? "Edit Question" : "Add Company Question"}
            </h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--fg-muted)]">Interview Round</label>
                <select
                  value={round}
                  onChange={(e) => setRound(e.target.value as InterviewRound)}
                  className="surface-subtle w-full rounded-xl px-3 py-2 text-sm text-[var(--fg)]"
                >
                  {Object.entries(ROUND_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  value={skill}
                  onChange={(e) => setSkill(e.target.value)}
                  placeholder="Skill"
                  className="surface-subtle col-span-1 rounded-xl px-3 py-2 text-xs text-[var(--fg)]"
                />
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(Number(e.target.value))}
                  className="surface-subtle rounded-xl px-2 py-2 text-xs text-[var(--fg)]"
                >
                  {[1, 2, 3, 4, 5].map((d) => (
                    <option key={d} value={d}>Diff {d}/5</option>
                  ))}
                </select>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "en" | "hi")}
                  className="surface-subtle rounded-xl px-2 py-2 text-xs text-[var(--fg)]"
                >
                  <option value="en">EN</option>
                  <option value="hi">HI</option>
                </select>
              </div>
              <textarea
                required
                minLength={10}
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Write the exact interview question your company wants asked..."
                className="surface-subtle w-full rounded-xl p-3 text-sm text-[var(--fg)]"
              />
              <input
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="Expected keywords (comma-separated)"
                className="surface-subtle w-full rounded-xl px-3 py-2 text-xs text-[var(--fg)]"
              />
              <div className="flex gap-2">
                <Button type="submit" disabled={saving} className="flex-1">
                  {saving ? "Saving…" : editingId ? "Save Changes" : "Add Question"}
                </Button>
                {editingId && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setEditingId(null);
                      setPrompt("");
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </Card>

          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFilterRound("all")}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  filterRound === "all"
                    ? "bg-teal-600 text-white"
                    : "surface-subtle text-[var(--fg-muted)]"
                }`}
              >
                All ({questions.length})
              </button>
              {Object.entries(ROUND_LABELS).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilterRound(k)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    filterRound === k
                      ? "bg-indigo-600 text-white"
                      : "surface-subtle text-[var(--fg-muted)]"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {visible.map((q) => (
                <Card key={q.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="indigo">{ROUND_LABELS[q.round]}</Badge>
                      <Badge tone="accent">{q.skill}</Badge>
                      <Badge tone="neutral">L{q.difficulty} · {q.language.toUpperCase()}</Badge>
                      <Badge tone={q.active ? "ok" : "warn"}>{q.active ? "ACTIVE" : "PAUSED"}</Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => toggleActive(q)}>
                        {q.active ? "Pause" : "Activate"}
                      </Button>
                      <button
                        type="button"
                        aria-label="Edit question"
                        onClick={() => {
                          setEditingId(q.id);
                          setRound(q.round);
                          setSkill(q.skill);
                          setDifficulty(q.difficulty);
                          setLanguage(q.language);
                          setPrompt(q.prompt);
                          setKeywords(q.expectedKeywords.join(", "));
                        }}
                        className="rounded-lg p-1.5 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete question"
                        onClick={() => handleDelete(q.id)}
                        className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-[var(--fg)]">{q.prompt}</p>
                  <p className="text-[11px] text-[var(--fg-muted)]">
                    Keywords: {q.expectedKeywords.join(", ") || "none"} · Updated by {q.updatedBy}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    </RecruiterShell>
  );
}

"use client";

import React, { useState } from "react";
import { Code2, Sparkles } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { secureFetch } from "@/lib/utils";
import type { CodeReviewResult } from "@/lib/store/types";

const TEMPLATES: Record<string, string> = {
  javascript: `// Problem: Two Sum in O(n) time\nfunction twoSum(nums, target) {\n  if (!nums || nums.length < 2) return [];\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n`,
  typescript: `export function twoSum(nums: number[], target: number): number[] {\n  if (nums.length < 2) return [];\n  const seen = new Map<number, number>();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need)!, i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n`,
  python: `def two_sum(nums, target):\n    if not nums or len(nums) < 2:\n        return []\n    seen = {}\n    for i, val in enumerate(nums):\n        need = target - val\n        if need in seen:\n            return [seen[need], i]\n        seen[val] = i\n    return []\n`,
  java: `import java.util.*;\nclass Solution {\n  public int[] twoSum(int[] nums, int target) {\n    if (nums == null || nums.length < 2) return new int[]{};\n    Map<Integer, Integer> seen = new HashMap<>();\n    for (int i = 0; i < nums.length; i++) {\n      int need = target - nums[i];\n      if (seen.containsKey(need)) return new int[]{seen.get(need), i};\n      seen.put(nums[i], i);\n    }\n    return new int[]{};\n  }\n}\n`,
  cpp: `#include <vector>\n#include <unordered_map>\nstd::vector<int> twoSum(const std::vector<int>& nums, int target) {\n  std::unordered_map<int, int> seen;\n  for (int i = 0; i < (int)nums.size(); ++i) {\n    int need = target - nums[i];\n    if (seen.count(need)) return {seen[need], i};\n    seen[nums[i]] = i;\n  }\n  return {};\n}\n`,
};

export function LiveCodeEditor({
  problemPrompt,
  geminiApiKey,
  onReviewed,
}: {
  problemPrompt?: string;
  geminiApiKey?: string;
  onReviewed?: (review: CodeReviewResult) => void;
}) {
  const [language, setLanguage] = useState<"javascript" | "typescript" | "python" | "java" | "cpp">("javascript");
  const [code, setCode] = useState(TEMPLATES.javascript);
  const [reviewing, setReviewing] = useState(false);
  const [review, setReview] = useState<CodeReviewResult | null>(null);

  const lineCount = code.split("\n").length;

  const runReview = async () => {
    setReviewing(true);
    try {
      const headers: HeadersInit = {};
      if (geminiApiKey?.trim()) headers["x-gemini-api-key"] = geminiApiKey.trim();
      const res = await secureFetch("/api/code/review", {
        method: "POST",
        headers,
        body: JSON.stringify({ code, language, problemPrompt }),
      });
      const data = await res.json();
      if (res.ok && data.review) {
        setReview(data.review);
        onReviewed?.(data.review);
      }
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] bg-slate-950 p-3 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-teal-300">
          <Code2 className="h-4 w-4" /> Live Coding Studio (Monaco-style)
        </span>
        <div className="flex items-center gap-2">
          <select
            value={language}
            onChange={(e) => {
              const next = e.target.value as typeof language;
              setLanguage(next);
              setCode(TEMPLATES[next]);
            }}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200"
          >
            <option value="javascript">JavaScript</option>
            <option value="typescript">TypeScript</option>
            <option value="python">Python</option>
            <option value="java">Java</option>
            <option value="cpp">C++</option>
          </select>
          <Button size="sm" onClick={runReview} disabled={reviewing}>
            <Sparkles className="h-3.5 w-3.5" />
            {reviewing ? "Reviewing…" : "AI Code Review"}
          </Button>
        </div>
      </div>

      <div className="flex overflow-hidden rounded-lg border border-slate-800 bg-slate-900/90 font-mono text-xs">
        <div
          aria-hidden="true"
          className="select-none border-r border-slate-800 bg-slate-950/60 px-2.5 py-2.5 text-right text-slate-500"
        >
          {Array.from({ length: lineCount }).map((_, i) => (
            <div key={i} className="leading-5">{i + 1}</div>
          ))}
        </div>
        <textarea
          aria-label="Live coding editor"
          spellCheck={false}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Tab") {
              e.preventDefault();
              const start = e.currentTarget.selectionStart;
              const end = e.currentTarget.selectionEnd;
              const next = code.slice(0, start) + "  " + code.slice(end);
              setCode(next);
            }
          }}
          rows={Math.max(9, lineCount)}
          className="w-full resize-y bg-transparent p-2.5 leading-5 text-slate-100 outline-none"
        />
      </div>

      {review && (
        <div className="space-y-2 rounded-lg border border-teal-500/30 bg-teal-500/10 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge tone="ok">Score: {review.score}/10</Badge>
              <Badge tone="indigo">Time: {review.timeComplexity}</Badge>
              <Badge tone="neutral">Space: {review.spaceComplexity}</Badge>
            </div>
            <span className="font-mono text-[10px] text-teal-300">{review.provider}</span>
          </div>
          {review.strengths.length > 0 && (
            <p className="text-emerald-300"><strong>Strengths:</strong> {review.strengths.join(" ")}</p>
          )}
          {review.issues.length > 0 && (
            <p className="text-amber-300"><strong>Issues:</strong> {review.issues.join(" ")}</p>
          )}
          {review.suggestions.length > 0 && (
            <p className="text-slate-200"><strong>Suggestions:</strong> {review.suggestions.join(" ")}</p>
          )}
        </div>
      )}
    </div>
  );
}

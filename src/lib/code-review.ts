import type { CodeReviewResult } from "@/lib/store/types";

export function reviewCodeStatic(
  code: string,
  language: string,
  problemPrompt?: string
): CodeReviewResult {
  const trimmed = code.trim();
  const lines = trimmed.split(/\r?\n/).filter(Boolean);
  const nestedLoops =
    /(for|while)\s*\([^)]*\)[\s\S]{0,160}(for|while)\s*\(/i.test(trimmed) ||
    /for\s+\w+\s+in\s+.*:\s*\n\s+for\s+/i.test(trimmed);
  const usesHash = /(Map|Set|dict|HashMap|unordered_map|\{\s*\})/i.test(trimmed);
  const hasEdgeCheck = /(if\s*\(\s*!|len\(|length\s*===?\s*0|null|undefined|None|throw\s+new)/i.test(
    trimmed
  );
  const hasComments = /(\/\/|\/\*|#\s)/.test(trimmed);
  const hasReturn = /\breturn\b/i.test(trimmed);

  const strengths: string[] = [];
  const issues: string[] = [];
  const suggestions: string[] = [];

  let score = 5.5;
  if (lines.length >= 6 && hasReturn) {
    score += 1.4;
    strengths.push("Clear function structure with an explicit return path.");
  } else {
    issues.push("Solution appears incomplete or missing an explicit return statement.");
  }
  if (usesHash) {
    score += 1.2;
    strengths.push("Uses hash-based lookup structure for O(1) average access.");
  }
  if (hasEdgeCheck) {
    score += 0.9;
    strengths.push("Handles empty/null boundary cases defensively.");
  } else {
    issues.push("Missing explicit edge-case guard (empty input, null, or single element).");
    suggestions.push("Add an early-return guard for empty/invalid inputs before iterating.");
  }
  if (nestedLoops && !usesHash) {
    score -= 1.0;
    issues.push("Nested iteration detected — likely O(n²) worst-case time complexity.");
    suggestions.push("Consider a HashMap/Set or two-pointer pattern to reduce time complexity to O(n).");
  }
  if (hasComments) {
    score += 0.5;
    strengths.push("Includes inline reasoning/comments explaining intent.");
  } else {
    suggestions.push("Briefly annotate key invariants and complexity trade-offs.");
  }
  if (/var\s+/.test(trimmed)) {
    issues.push("Uses function-scoped `var`; prefer `const`/`let` for predictable scoping.");
  }
  if (/eval\(|exec\(/.test(trimmed)) {
    score -= 2.0;
    issues.push("Security warning: avoid `eval`/`exec` on untrusted input.");
  }
  if (problemPrompt && lines.length >= 4) {
    suggestions.push("Add 2–3 unit test cases covering normal, duplicate, and boundary inputs.");
  }

  return {
    language,
    score: Number(Math.max(0, Math.min(10, score)).toFixed(1)),
    timeComplexity: nestedLoops ? "O(n²)" : usesHash ? "O(n)" : "O(n)",
    spaceComplexity: usesHash ? "O(n)" : "O(1)",
    strengths: strengths.length ? strengths : ["Readable syntax and valid formatting."],
    issues,
    suggestions: suggestions.length ? suggestions : ["Looks solid — explain trade-offs aloud to your interviewer."],
    provider: "local-static-reviewer",
  };
}

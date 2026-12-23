export interface AptitudeQuestion {
  id: string;
  category: "Logical Reasoning" | "Quantitative Aptitude" | "Pattern Recognition" | "Data Interpretation";
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export const APTITUDE_BANK: AptitudeQuestion[] = [
  {
    id: "apt_1",
    category: "Logical Reasoning",
    prompt: "All distributed caches are fast. Some Redis clusters are distributed caches. Which conclusion MUST follow?",
    options: [
      "All Redis clusters are fast",
      "Some Redis clusters are fast",
      "No Redis clusters are fast",
      "All fast systems are Redis clusters",
    ],
    correctIndex: 1,
    explanation: "Since some Redis clusters are distributed caches and all distributed caches are fast, those overlapping Redis clusters must be fast.",
  },
  {
    id: "apt_2",
    category: "Pattern Recognition",
    prompt: "Find the next number in the series: 2, 6, 12, 20, 30, ?",
    options: ["38", "40", "42", "44"],
    correctIndex: 2,
    explanation: "Differences grow by +2 each step (+4, +6, +8, +10, +12). So 30 + 12 = 42.",
  },
  {
    id: "apt_3",
    category: "Quantitative Aptitude",
    prompt: "An API handles 240 requests/sec. After optimization, latency drops 40% and throughput rises 25%. What is the new throughput?",
    options: ["280 req/s", "300 req/s", "320 req/s", "340 req/s"],
    correctIndex: 1,
    explanation: "240 × 1.25 = 300 requests/sec.",
  },
  {
    id: "apt_4",
    category: "Quantitative Aptitude",
    prompt: "A team ships 60% of a sprint in 6 days at constant speed. How many total days does the entire sprint take?",
    options: ["8 days", "9 days", "10 days", "12 days"],
    correctIndex: 2,
    explanation: "60% in 6 days means 10% per day, so 100% takes 10 days.",
  },
  {
    id: "apt_5",
    category: "Data Interpretation",
    prompt: "Two servers handle 99.0% and 99.0% uptime independently in active-active failover. What is their combined system availability?",
    options: ["99.00%", "99.50%", "99.90%", "99.99%"],
    correctIndex: 3,
    explanation: "Both fail simultaneously with probability 0.01 × 0.01 = 0.0001, so combined uptime = 1 − 0.0001 = 99.99%.",
  },
  {
    id: "apt_6",
    category: "Logical Reasoning",
    prompt: "If A is faster than B, C is slower than B, and D is faster than A, who is the slowest?",
    options: ["A", "B", "C", "D"],
    correctIndex: 2,
    explanation: "Order from fastest to slowest: D > A > B > C, so C is slowest.",
  },
  {
    id: "apt_7",
    category: "Quantitative Aptitude",
    prompt: "A binary search scans a sorted array of 1,024 elements. What is the maximum number of comparisons needed?",
    options: ["10", "11", "16", "32"],
    correctIndex: 1,
    explanation: "⌊log₂(1024)⌋ + 1 = 10 + 1 = 11 worst-case comparisons.",
  },
  {
    id: "apt_8",
    category: "Pattern Recognition",
    prompt: "If CODE is written as DPEF, how is LIVE written in the same cipher?",
    options: ["MJWF", "KJUE", "MJVE", "NKXG"],
    correctIndex: 0,
    explanation: "Each letter shifts forward by +1: L→M, I→J, V→W, E→F.",
  },
];

export function getPublicAptitudeSet(count = 6) {
  return APTITUDE_BANK.slice(0, count).map(({ correctIndex: _c, explanation: _e, ...rest }) => rest);
}

export function gradeAptitudeAnswers(answers: Record<string, number>): {
  correct: number;
  total: number;
  percent: number;
  scoreOutOf10: number;
  breakdown: Array<{ id: string; category: string; isCorrect: boolean; correctIndex: number; explanation: string }>;
} {
  const breakdown = APTITUDE_BANK.filter((q) => answers[q.id] !== undefined).map((q) => {
    const isCorrect = answers[q.id] === q.correctIndex;
    return {
      id: q.id,
      category: q.category,
      isCorrect,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    };
  });
  const total = Math.max(1, breakdown.length);
  const correct = breakdown.filter((b) => b.isCorrect).length;
  const percent = Math.round((correct / total) * 100);
  const scoreOutOf10 = Number(((correct / total) * 10).toFixed(1));
  return { correct, total, percent, scoreOutOf10, breakdown };
}

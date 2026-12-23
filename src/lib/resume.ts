import type { ResumeJdAnalysis } from "@/lib/store/types";

const KNOWN_SKILLS = [
  "React",
  "Next.js",
  "TypeScript",
  "JavaScript",
  "Node.js",
  "Python",
  "FastAPI",
  "Java",
  "C++",
  "SQL",
  "Postgres",
  "MongoDB",
  "Redis",
  "Docker",
  "Kubernetes",
  "AWS",
  "Firebase",
  "WebRTC",
  "LiveKit",
  "GraphQL",
  "REST",
  "System Design",
  "DSA",
  "Algorithms",
  "Machine Learning",
  "Gemini",
  "OpenAI",
  "LLM",
  "Tailwind",
  "Git",
  "CI/CD",
  "Testing",
  "Security",
];

export function extractSkills(text: string): string[] {
  const lower = text.toLowerCase();
  return KNOWN_SKILLS.filter((skill) => {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(lower);
  });
}

export function extractResumeClaims(text: string): string[] {
  const lines = text
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((l) => l.trim().replace(/^[-*•\d.)\s]+/, ""))
    .filter((l) => l.length >= 24 && l.length <= 200);

  const metricLines = lines.filter((l) =>
    /(\d+%|reduced|improved|built|scaled|designed|led|shipped|deployed|created|optimized|\d+x|\d+\s*(ms|s|k|m|users|rps))/i.test(
      l
    )
  );
  return (metricLines.length ? metricLines : lines).slice(0, 5);
}

export function analyzeResumeAndJd(
  resumeText: string,
  jdText: string,
  language: "en" | "hi" = "en"
): ResumeJdAnalysis {
  const resumeSkills = extractSkills(resumeText);
  const jdSkills = extractSkills(jdText);
  const resumeClaims = extractResumeClaims(resumeText);

  const targetSkills = jdSkills.length ? jdSkills : resumeSkills;
  const resumeSet = new Set(resumeSkills.map((s) => s.toLowerCase()));
  const matchedSkills = targetSkills.filter((s) => resumeSet.has(s.toLowerCase()));
  const missingSkills = targetSkills.filter((s) => !resumeSet.has(s.toLowerCase()));

  const matchPercent = targetSkills.length
    ? Math.round((matchedSkills.length / targetSkills.length) * 100)
    : 50;

  const personalizedQuestions: string[] = [];
  if (resumeClaims[0]) {
    personalizedQuestions.push(
      language === "hi"
        ? `आपके रिज़्यूमे के प्रोजेक्ट "${resumeClaims[0]}" में आपकी मुख्य ज़िम्मेदारी और सबसे बड़ी तकनीकी चुनौती क्या थी?`
        : `On your resume claim: "${resumeClaims[0]}" — what was your individual ownership, architecture choice, and measured outcome?`
    );
  }
  if (matchedSkills[0]) {
    personalizedQuestions.push(
      language === "hi"
        ? `आप ${matchedSkills[0]} में मजबूत हैं। एक प्रोडक्शन बग या परफॉरमेंस समस्या बताएं जो आपने हल की।`
        : `Both your resume and the JD emphasize ${matchedSkills[0]}. Walk through a real production trade-off or bottleneck you solved with it.`
    );
  }
  if (missingSkills[0]) {
    personalizedQuestions.push(
      language === "hi"
        ? `JD में ${missingSkills[0]} माँगा गया है। आप इसे जल्दी सीखकर पहले सप्ताह में कैसे लागू करेंगे?`
        : `The job description prioritizes ${missingSkills[0]}, which isn't listed on your resume. How would you ramp up and design a safe first milestone using it?`
    );
  }
  if (personalizedQuestions.length === 0) {
    personalizedQuestions.push(
      language === "hi"
        ? "अपने सबसे प्रभावशाली प्रोजेक्ट का आर्किटेक्चर और उसके मुख्य ट्रेड-ऑफ समझाएं।"
        : "Walk through your most impactful project end-to-end: architecture, key trade-offs, and how you measured success."
    );
  }

  return {
    resumeSkills,
    resumeClaims,
    jdSkills,
    matchedSkills,
    missingSkills,
    matchPercent,
    personalizedQuestions,
  };
}

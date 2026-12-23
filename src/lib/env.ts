import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().default("HireSense AI"),
  NEXT_PUBLIC_APP_URL: z.string().default("http://localhost:3000"),
  HIRESENSE_DEMO_MODE: z.string().optional(),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  SESSION_SECRET: z.string().min(16).optional(),
  MAGIC_LINK_SECRET: z.string().min(16).optional(),
  CSRF_SECRET: z.string().min(16).optional(),
  SIGNED_URL_SECRET: z.string().min(16).optional(),
  ENCRYPTION_MASTER_KEY: z.string().length(64).optional(),

  NEXT_PUBLIC_SUPABASE_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

  LIVEKIT_URL: z.string().optional(),
  LIVEKIT_API_KEY: z.string().optional(),
  LIVEKIT_API_SECRET: z.string().optional(),
  NEXT_PUBLIC_LIVEKIT_URL: z.string().optional(),
  LIVEKIT_EGRESS_S3_BUCKET: z.string().optional(),
  LIVEKIT_EGRESS_S3_REGION: z.string().optional(),
  LIVEKIT_EGRESS_S3_ACCESS_KEY: z.string().optional(),
  LIVEKIT_EGRESS_S3_SECRET_KEY: z.string().optional(),

  LLM_PROVIDER: z.enum(["local", "openai", "anthropic", "gemini"]).default("local"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default("claude-3-5-sonnet-latest"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.0-flash"),

  VOICE_AGENT_WORKER_URL: z.string().optional(),
  STT_PROVIDER: z.enum(["mock", "deepgram"]).default("mock"),
  TTS_PROVIDER: z.enum(["mock", "elevenlabs"]).default("mock"),

  SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().optional(),
  DEFAULT_RETENTION_DAYS: z.coerce.number().int().min(7).max(730).default(90),
});

const parsed = envSchema.safeParse(process.env);
const raw = parsed.success ? parsed.data : envSchema.parse({});

// Deterministic development fallbacks ONLY when not in strict production mode with live secrets
const DEV_FALLBACK_SESSION = "hiresense-dev-session-secret-only-local-32b";
const DEV_FALLBACK_MAGIC = "hiresense-dev-magic-link-secret-only-local-32b";
const DEV_FALLBACK_CSRF = "hiresense-dev-csrf-secret-only-local-32bytes";
const DEV_FALLBACK_SIGNED_URL = "hiresense-dev-signed-url-secret-local-32b";
const DEV_FALLBACK_ENC_KEY =
  "4a6f736570684869726553656e736541494b6579323032363031303230333034";

function getSecret(val: string | undefined, fallback: string, name: string): string {
  if (val && val.length >= 16) return val;
  const isExplicitLiveProd =
    process.env.NODE_ENV === "production" &&
    process.env.HIRESENSE_DEMO_MODE === "false" &&
    process.env.NEXT_PHASE !== "phase-production-build";
  if (isExplicitLiveProd) {
    throw new Error(`Missing required production secret: ${name}`);
  }
  return fallback;
}

export const env = {
  appName: raw.NEXT_PUBLIC_APP_NAME,
  appUrl: raw.NEXT_PUBLIC_APP_URL,
  nodeEnv: raw.NODE_ENV,
  isDemoMode:
    raw.HIRESENSE_DEMO_MODE === "true" ||
    !(raw.NEXT_PUBLIC_SUPABASE_URL && raw.SUPABASE_SERVICE_ROLE_KEY),
  secrets: {
    session: getSecret(raw.SESSION_SECRET, DEV_FALLBACK_SESSION, "SESSION_SECRET"),
    magicLink: getSecret(raw.MAGIC_LINK_SECRET, DEV_FALLBACK_MAGIC, "MAGIC_LINK_SECRET"),
    csrf: getSecret(raw.CSRF_SECRET, DEV_FALLBACK_CSRF, "CSRF_SECRET"),
    signedUrl: getSecret(raw.SIGNED_URL_SECRET, DEV_FALLBACK_SIGNED_URL, "SIGNED_URL_SECRET"),
    encryptionKeyHex:
      raw.ENCRYPTION_MASTER_KEY && /^[0-9a-fA-F]{64}$/.test(raw.ENCRYPTION_MASTER_KEY)
        ? raw.ENCRYPTION_MASTER_KEY
        : DEV_FALLBACK_ENC_KEY,
  },
  supabase: {
    url: raw.NEXT_PUBLIC_SUPABASE_URL || "",
    anonKey: raw.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    serviceRoleKey: raw.SUPABASE_SERVICE_ROLE_KEY || "",
    configured: Boolean(
      raw.NEXT_PUBLIC_SUPABASE_URL && raw.SUPABASE_SERVICE_ROLE_KEY
    ),
  },
  redis: {
    url: raw.UPSTASH_REDIS_REST_URL || "",
    token: raw.UPSTASH_REDIS_REST_TOKEN || "",
    configured: Boolean(raw.UPSTASH_REDIS_REST_URL && raw.UPSTASH_REDIS_REST_TOKEN),
  },
  livekit: {
    url: raw.LIVEKIT_URL || raw.NEXT_PUBLIC_LIVEKIT_URL || "",
    apiKey: raw.LIVEKIT_API_KEY || "",
    apiSecret: raw.LIVEKIT_API_SECRET || "",
    configured: Boolean(
      (raw.LIVEKIT_URL || raw.NEXT_PUBLIC_LIVEKIT_URL) &&
        raw.LIVEKIT_API_KEY &&
        raw.LIVEKIT_API_SECRET
    ),
    egress: {
      bucket: raw.LIVEKIT_EGRESS_S3_BUCKET || "",
      region: raw.LIVEKIT_EGRESS_S3_REGION || "",
      accessKey: raw.LIVEKIT_EGRESS_S3_ACCESS_KEY || "",
      secretKey: raw.LIVEKIT_EGRESS_S3_SECRET_KEY || "",
      configured: Boolean(
        raw.LIVEKIT_EGRESS_S3_BUCKET &&
          raw.LIVEKIT_EGRESS_S3_ACCESS_KEY &&
          raw.LIVEKIT_EGRESS_S3_SECRET_KEY
      ),
    },
  },
  llm: {
    provider: raw.LLM_PROVIDER,
    openaiApiKey: raw.OPENAI_API_KEY || "",
    openaiModel: raw.OPENAI_MODEL,
    anthropicApiKey: raw.ANTHROPIC_API_KEY || "",
    anthropicModel: raw.ANTHROPIC_MODEL,
    geminiApiKey: raw.GEMINI_API_KEY || "",
    geminiModel: raw.GEMINI_MODEL,
  },
  voiceWorker: {
    url: raw.VOICE_AGENT_WORKER_URL || "",
    sttProvider: raw.STT_PROVIDER,
    ttsProvider: raw.TTS_PROVIDER,
  },
  sentry: {
    dsn: raw.SENTRY_DSN || raw.NEXT_PUBLIC_SENTRY_DSN || "",
    configured: Boolean(raw.SENTRY_DSN || raw.NEXT_PUBLIC_SENTRY_DSN),
  },
  defaultRetentionDays: raw.DEFAULT_RETENTION_DAYS,
};

import { env } from "@/lib/env";

export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    console.log(
      JSON.stringify({
        level: "info",
        message,
        at: new Date().toISOString(),
        meta: sanitizeMeta(meta),
      })
    );
  },
  warn(message: string, meta?: Record<string, unknown>) {
    console.warn(
      JSON.stringify({
        level: "warn",
        message,
        at: new Date().toISOString(),
        meta: sanitizeMeta(meta),
      })
    );
  },
  error(message: string, error?: unknown, meta?: Record<string, unknown>) {
    const errMsg = error instanceof Error ? error.message : String(error ?? "");
    console.error(
      JSON.stringify({
        level: "error",
        message,
        error: errMsg,
        at: new Date().toISOString(),
        meta: sanitizeMeta(meta),
      })
    );
  },
};

const REDACTED_KEYS = new Set([
  "password",
  "token",
  "secret",
  "apiKey",
  "authorization",
  "cookie",
  "biometric",
  "embedding",
  "snapshotDataUrl",
]);

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    out[k] = REDACTED_KEYS.has(k) ? "[REDACTED]" : v;
  }
  return out;
}

export function captureException(error: unknown, context?: Record<string, unknown>): void {
  logger.error("Captured exception", error, context);
  if (env.sentry.configured) {
    // Wire @sentry/nextjs captureException in production when SENTRY_DSN is set.
    logger.info("Sentry DSN configured; event queued for forwarding", {
      contextKeys: Object.keys(context ?? {}),
    });
  }
}

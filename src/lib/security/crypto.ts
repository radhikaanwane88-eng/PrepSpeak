import crypto from "node:crypto";
import { env } from "@/lib/env";

function getKeyBuffer(): Buffer {
  return Buffer.from(env.secrets.encryptionKeyHex, "hex");
}

export interface EncryptedPayload {
  ivHex: string;
  authTagHex: string;
  ciphertextBase64: string;
}

export function encryptAtRest(plaintext: string | Buffer): EncryptedPayload {
  const key = getKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const input = typeof plaintext === "string" ? Buffer.from(plaintext, "utf8") : plaintext;
  const encrypted = Buffer.concat([cipher.update(input), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ivHex: iv.toString("hex"),
    authTagHex: authTag.toString("hex"),
    ciphertextBase64: encrypted.toString("base64"),
  };
}

export function decryptAtRest(payload: EncryptedPayload): Buffer {
  const key = getKeyBuffer();
  const iv = Buffer.from(payload.ivHex, "hex");
  const authTag = Buffer.from(payload.authTagHex, "hex");
  const ciphertext = Buffer.from(payload.ciphertextBase64, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function hashIdentifier(value: string, salt = "hiresense-id-v1"): string {
  return crypto
    .createHash("sha256")
    .update(`${salt}:${value}`)
    .digest("hex")
    .slice(0, 24);
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function createSignedUrlToken(
  blobKey: string,
  orgId: string,
  ttlSeconds = 120
): { token: string; expiresAt: number } {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(
    JSON.stringify({ k: blobKey, o: orgId, exp: expiresAt }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", env.secrets.signedUrl)
    .update(payload)
    .digest("base64url");
  return { token: `${payload}.${sig}`, expiresAt };
}

export function verifySignedUrlToken(
  token: string
): { valid: true; blobKey: string; orgId: string; expiresAt: number } | { valid: false; reason: string } {
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false, reason: "malformed" };
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", env.secrets.signedUrl)
    .update(payload)
    .digest("base64url");
  if (!timingSafeEqualStr(sig, expected)) return { valid: false, reason: "bad_signature" };

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      k: string;
      o: string;
      exp: number;
    };
    if (!parsed.k || !parsed.o || typeof parsed.exp !== "number") {
      return { valid: false, reason: "bad_payload" };
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return { valid: false, reason: "expired" };
    }
    return { valid: true, blobKey: parsed.k, orgId: parsed.o, expiresAt: parsed.exp };
  } catch {
    return { valid: false, reason: "parse_error" };
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return timingSafeEqualStr(derived, expectedHex);
}

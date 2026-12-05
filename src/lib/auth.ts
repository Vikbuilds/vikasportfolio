import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "vikas_admin_session";

const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface SessionPayload {
  role: "admin";
  iat: number;
  exp: number;
  jti: string;
}

function getSigningSecret(): string | null {
  const secret =
    process.env.SESSION_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD?.trim();

  if (secret && secret.length >= 8) {
    return crypto.createHash("sha256").update(`vikas-portfolio:${secret}`).digest("hex");
  }

  if (process.env.NODE_ENV !== "production") {
    return crypto.createHash("sha256").update("dev-only-local-session-secret").digest("hex");
  }

  return null;
}

/**
 * Constant-time string comparison using SHA-256 digests.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Verify admin password against ADMIN_PASSWORD env var.
 * Supports plain text or `scrypt:<salt>:<hex>` format.
 */
export function verifyAdminPassword(input: string): { ok: boolean; misconfigured?: boolean } {
  const configured = process.env.ADMIN_PASSWORD?.trim();
  if (!configured) {
    if (process.env.NODE_ENV !== "production") {
      return { ok: timingSafeEqualStrings(input, "admin-dev-only") };
    }
    return { ok: false, misconfigured: true };
  }

  if (configured.startsWith("scrypt:")) {
    const parts = configured.split(":");
    if (parts.length !== 3) return { ok: false };
    const [, salt, expectedHex] = parts;
    const derived = crypto.scryptSync(input, salt, 64).toString("hex");
    return { ok: timingSafeEqualStrings(derived, expectedHex) };
  }

  return { ok: timingSafeEqualStrings(input, configured) };
}

export function createSessionToken(role: "admin" = "admin"): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;

  const now = Date.now();
  const payload: SessionPayload = {
    role,
    iat: now,
    exp: now + ADMIN_SESSION_TTL_MS,
    jti: crypto.randomBytes(16).toString("hex"),
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  expectedRole: "admin" = "admin"
): boolean {
  if (!token || typeof token !== "string") return false;
  const secret = getSigningSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;

  const expectedSig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  if (!timingSafeEqualStrings(sig, expectedSig)) return false;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;

    if (payload.role !== expectedRole) return false;
    if (typeof payload.exp !== "number" || payload.exp <= Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token, "admin");
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  };
}

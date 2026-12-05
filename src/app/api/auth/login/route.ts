import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
  isAdminAuthenticated,
  verifyAdminPassword,
} from "@/lib/auth";
import { getStorageMode } from "@/lib/content-store";
import {
  checkRateLimit,
  getClientIp,
  resetRateLimit,
  verifySameOrigin,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json(
    {
      authenticated,
      storageMode: authenticated ? getStorageMode() : undefined,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const limitKey = `admin-login:${ip}`;
  const limit = checkRateLimit(limitKey, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many login attempts. Try again in ${limit.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: { password?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!password || password.length > 256) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const result = verifyAdminPassword(password);
  if (result.misconfigured) {
    return NextResponse.json(
      { error: "Server authentication is not configured (ADMIN_PASSWORD missing)." },
      { status: 503 }
    );
  }

  if (!result.ok) {
    console.warn(`[AUDIT] Failed admin login from IP=${ip} at ${new Date().toISOString()}`);
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  const token = createSessionToken("admin");
  if (!token) {
    return NextResponse.json(
      { error: "Session secret is not configured." },
      { status: 503 }
    );
  }

  resetRateLimit(limitKey);
  console.info(`[AUDIT] Admin login succeeded from IP=${ip} at ${new Date().toISOString()}`);

  const response = NextResponse.json({
    ok: true,
    storageMode: getStorageMode(),
  });
  response.cookies.set(ADMIN_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}

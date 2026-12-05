import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdminAuthenticated } from "@/lib/auth";
import { readContent, writeContent, type Observation } from "@/lib/content-store";
import { checkRateLimit, getClientIp, sanitizeText, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

async function requireAdmin(req: NextRequest, mutate = false) {
  if (mutate && !verifySameOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (mutate) {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`admin-mutate:${ip}`, 60, 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, false);
  if (denied) return denied;

  const observations = await readContent("observations");
  return NextResponse.json({ observations }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, true);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const content = sanitizeText(body.content, 2000);
  if (!content) {
    return NextResponse.json({ error: "Observation content is required" }, { status: 400 });
  }

  const tag = sanitizeText(body.tag, 32).toLowerCase().replace(/[^a-z0-9-_]/g, "") || undefined;
  const visibility = body.visibility === "private" ? "private" : "public";
  const pinned = Boolean(body.pinned);

  const observations = await readContent("observations");
  const newItem: Observation = {
    id: `obs-${crypto.randomBytes(4).toString("hex")}`,
    content,
    tag,
    pinned,
    visibility,
    createdAt: new Date().toISOString(),
  };

  const updated = [newItem, ...observations];
  try {
    const { mode } = await writeContent(
      "observations",
      updated,
      `chore(observations): log new ${visibility} observation`
    );
    console.info(`[AUDIT] Admin created observation ${newItem.id} (${visibility}) via ${mode}`);
    revalidatePath("/");
    revalidatePath("/observations");
    return NextResponse.json({ ok: true, observation: newItem, observations: updated, mode });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save observation";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req, true);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const id = sanitizeText(body.id, 64);
  if (!id) {
    return NextResponse.json({ error: "Observation id is required" }, { status: 400 });
  }

  const observations = await readContent("observations");
  const index = observations.findIndex((o) => o.id === id);
  if (index === -1) {
    return NextResponse.json({ error: "Observation not found" }, { status: 404 });
  }

  const current = observations[index];
  const nextContent =
    body.content !== undefined ? sanitizeText(body.content, 2000) : current.content;
  if (!nextContent) {
    return NextResponse.json({ error: "Observation content cannot be empty" }, { status: 400 });
  }

  const nextTag =
    body.tag !== undefined
      ? sanitizeText(body.tag, 32).toLowerCase().replace(/[^a-z0-9-_]/g, "") || undefined
      : current.tag;

  const updatedItem: Observation = {
    ...current,
    content: nextContent,
    tag: nextTag,
    visibility:
      body.visibility === "private" || body.visibility === "public"
        ? body.visibility
        : current.visibility,
    pinned: typeof body.pinned === "boolean" ? body.pinned : current.pinned,
    updatedAt: new Date().toISOString(),
  };

  const updated = [...observations];
  updated[index] = updatedItem;

  try {
    const { mode } = await writeContent(
      "observations",
      updated,
      `chore(observations): update observation ${id}`
    );
    revalidatePath("/");
    revalidatePath("/observations");
    return NextResponse.json({ ok: true, observation: updatedItem, observations: updated, mode });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update observation";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req, true);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const id = sanitizeText(body.id, 64);
  if (!id) {
    return NextResponse.json({ error: "Observation id is required" }, { status: 400 });
  }

  const observations = await readContent("observations");
  const updated = observations.filter((o) => o.id !== id);
  if (updated.length === observations.length) {
    return NextResponse.json({ error: "Observation not found" }, { status: 404 });
  }

  try {
    const { mode } = await writeContent(
      "observations",
      updated,
      `chore(observations): delete observation ${id}`
    );
    revalidatePath("/");
    revalidatePath("/observations");
    return NextResponse.json({ ok: true, observations: updated, mode });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete observation";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

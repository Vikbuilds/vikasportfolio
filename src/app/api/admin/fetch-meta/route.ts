import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  // Block private IPv4 ranges and cloud metadata IPs
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  return false;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractMetaTag(html: string, attrName: string, attrValue: string): string | undefined {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<meta[^>]*${attrName}=["']${escaped}["'][^>]*content=["']([^"']*)["'][^>]*>`,
      "i"
    ),
    new RegExp(
      `<meta[^>]*content=["']([^"']*)["'][^>]*${attrName}=["']${escaped}["'][^>]*>`,
      "i"
    ),
  ];
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) return decodeHtmlEntities(match[1]);
  }
  return undefined;
}

function extractLinkHref(html: string, relPattern: string): string | undefined {
  const patterns = [
    new RegExp(
      `<link[^>]*rel=["'][^"']*${relPattern}[^"']*["'][^>]*href=["']([^"']*)["'][^>]*>`,
      "i"
    ),
    new RegExp(
      `<link[^>]*href=["']([^"']*)["'][^>]*rel=["'][^"']*${relPattern}[^"']*["'][^>]*>`,
      "i"
    ),
  ];
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) return match[1].trim();
  }
  return undefined;
}

function resolveUrl(raw: string | undefined, base: string): string | undefined {
  if (!raw) return undefined;
  try {
    const resolved = new URL(raw, base);
    if (resolved.protocol === "https:" || resolved.protocol === "http:") {
      return resolved.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`admin-fetch-meta:${ip}`, 30, 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body: { url?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  if (!rawUrl || rawUrl.length > 500) {
    return NextResponse.json({ error: "Valid URL is required" }, { status: 400 });
  }

  const normalizedUrl =
    rawUrl.startsWith("http://") || rawUrl.startsWith("https://")
      ? rawUrl
      : `https://${rawUrl}`;

  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    return NextResponse.json({ error: "Invalid URL format" }, { status: 400 });
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return NextResponse.json({ error: "Unsupported URL protocol" }, { status: 400 });
  }

  if (isBlockedHostname(parsed.hostname)) {
    return NextResponse.json({ error: "Blocked host" }, { status: 400 });
  }

  const domain = parsed.hostname.replace(/^www\./, "");
  const fallbackIcon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; PortfolioMetadataBot/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });

    if (!res.ok) {
      return NextResponse.json({
        title: domain,
        description: "",
        domain,
        url: parsed.toString(),
        icon: fallbackIcon,
      });
    }

    const finalUrl = res.url || parsed.toString();
    const html = (await res.text()).slice(0, 200_000);

    const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title =
      extractMetaTag(html, "property", "og:title") ||
      extractMetaTag(html, "name", "twitter:title") ||
      (titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1]) : "") ||
      domain;

    const description =
      extractMetaTag(html, "property", "og:description") ||
      extractMetaTag(html, "name", "twitter:description") ||
      extractMetaTag(html, "name", "description") ||
      "";

    const author = extractMetaTag(html, "name", "author") || undefined;

    const ogImage = resolveUrl(
      extractMetaTag(html, "property", "og:image") ||
        extractMetaTag(html, "name", "twitter:image"),
      finalUrl
    );

    const icon =
      resolveUrl(
        extractLinkHref(html, "apple-touch-icon") ||
          extractLinkHref(html, "icon") ||
          extractLinkHref(html, "shortcut icon"),
        finalUrl
      ) || fallbackIcon;

    return NextResponse.json({
      title: title.slice(0, 120),
      description: description.slice(0, 400),
      domain,
      url: finalUrl,
      author: author?.slice(0, 100),
      icon,
      ogImage,
    });
  } catch {
    return NextResponse.json({
      title: domain,
      description: "",
      domain,
      url: parsed.toString(),
      icon: fallbackIcon,
    });
  } finally {
    clearTimeout(timeout);
  }
}

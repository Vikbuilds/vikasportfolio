import { NextRequest, NextResponse } from "next/server";

const SCANNER_PREFIXES = [
  "/wp-admin",
  "/wp-login",
  "/wp-content",
  "/wp-includes",
  "/.git",
  "/.env",
  "/app/",
  "/hc/",
  "/en/",
  "/fr/",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const lower = pathname.toLowerCase();

  // Allow the real root sitemap.xml
  if (lower === "/sitemap.xml") {
    return NextResponse.next();
  }

  // Short-circuit common bot/sitemap/scanner probes before RootLayout & analytics run
  const isProbeExtension =
    lower.endsWith(".xml") ||
    lower.endsWith(".php") ||
    lower.endsWith(".asp") ||
    lower.endsWith(".aspx");

  const isScannerPrefix = SCANNER_PREFIXES.some((prefix) => lower.startsWith(prefix));

  if (isProbeExtension || isScannerPrefix) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

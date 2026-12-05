import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  getStorageMode,
  readContent,
  writeContent,
  type AboutContent,
  type FavoriteCategory,
  type FavoriteItem,
  type ProjectItem,
} from "@/lib/content-store";
import {
  checkRateLimit,
  getClientIp,
  sanitizeText,
  sanitizeUrl,
  verifySameOrigin,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const VALID_FAVORITE_CATEGORIES: FavoriteCategory[] = [
  "Books",
  "Movies",
  "Tools",
  "Design",
  "Inspiration",
  "People",
  "Fonts",
  "Products",
];

export async function GET() {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [about, projects, favorites, observations] = await Promise.all([
    readContent("about"),
    readContent("projects"),
    readContent("favorites"),
    readContent("observations"),
  ]);

  return NextResponse.json(
    {
      about,
      projects,
      favorites,
      observations,
      storageMode: getStorageMode(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`admin-mutate:${ip}`, 60, 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body: { section?: unknown; data?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const section = body.section;
  const raw = body.data;

  try {
    if (section === "about") {
      if (!raw || typeof raw !== "object") {
        return NextResponse.json({ error: "Invalid about payload" }, { status: 400 });
      }
      const r = raw as Record<string, unknown>;
      const paragraphsRaw = Array.isArray(r.storyParagraphs) ? r.storyParagraphs : [];
      const sanitized: AboutContent = {
        introText: sanitizeText(r.introText, 1000),
        contactText: sanitizeText(r.contactText, 500),
        email: sanitizeText(r.email, 120) || "vikasacharyaaa@gmail.com",
        storyParagraphs: paragraphsRaw
          .slice(0, 20)
          .map((p, idx) => {
            const obj = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
            return {
              id: sanitizeText(obj.id, 40) || `para-${idx + 1}`,
              text: sanitizeText(obj.text, 2000),
            };
          })
          .filter((p) => p.text.length > 0),
      };

      const { mode } = await writeContent("about", sanitized, "chore(admin): update about section");
      console.info(`[AUDIT] Admin updated section=about via ${mode} from IP=${ip}`);
      revalidatePath("/");
      return NextResponse.json({ ok: true, data: sanitized, mode });
    }

    if (section === "projects") {
      if (!Array.isArray(raw)) {
        return NextResponse.json({ error: "Invalid projects payload" }, { status: 400 });
      }
      const sanitized: ProjectItem[] = raw
        .slice(0, 50)
        .map((item) => {
          const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const status: ProjectItem["status"] =
            obj.status === "building" || obj.status === "coming-soon" ? obj.status : "live";
          const techRaw = Array.isArray(obj.techStack) ? obj.techStack : [];
          return {
            title: sanitizeText(obj.title, 100),
            description: sanitizeText(obj.description, 400),
            thumbnail: sanitizeUrl(obj.thumbnail as string) || "/projects/craked.png",
            icon: sanitizeUrl(obj.icon as string) || undefined,
            liveUrl: sanitizeUrl(obj.liveUrl as string) || undefined,
            githubUrl: sanitizeUrl(obj.githubUrl as string) || undefined,
            techStack: techRaw.slice(0, 12).map((t) => sanitizeText(t, 40)).filter(Boolean),
            status,
          };
        })
        .filter((p) => p.title.length > 0);

      const { mode } = await writeContent(
        "projects",
        sanitized,
        "chore(admin): update projects"
      );
      revalidatePath("/");
      return NextResponse.json({ ok: true, data: sanitized, mode });
    }

    if (section === "favorites") {
      if (!Array.isArray(raw)) {
        return NextResponse.json({ error: "Invalid favorites payload" }, { status: 400 });
      }
      const sanitized: FavoriteItem[] = raw
        .slice(0, 200)
        .map((item, idx) => {
          const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const cat = VALID_FAVORITE_CATEGORIES.includes(obj.category as FavoriteCategory)
            ? (obj.category as FavoriteCategory)
            : "Inspiration";
          const cleanUrl = sanitizeUrl(obj.url as string) || "https://vikasacharya.me";
          let domain = sanitizeText(obj.domain, 100);
          if (!domain && cleanUrl.startsWith("http")) {
            try {
              domain = new URL(cleanUrl).hostname.replace(/^www\./, "");
            } catch {
              domain = "";
            }
          }
          return {
            id: sanitizeText(obj.id, 80) || `fav-${idx + 1}`,
            title: sanitizeText(obj.title, 120),
            author: sanitizeText(obj.author, 100) || undefined,
            description: sanitizeText(obj.description, 400),
            domain,
            url: cleanUrl,
            category: cat,
            icon: sanitizeUrl(obj.icon as string) || undefined,
            ogImage: sanitizeUrl(obj.ogImage as string) || undefined,
            coverImage: sanitizeUrl(obj.coverImage as string) || undefined,
          };
        })
        .filter((f) => f.title.length > 0);

      const { mode } = await writeContent(
        "favorites",
        sanitized,
        "chore(admin): update favorites"
      );
      revalidatePath("/favorites");
      return NextResponse.json({ ok: true, data: sanitized, mode });
    }

    return NextResponse.json({ error: "Unsupported section" }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save content";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

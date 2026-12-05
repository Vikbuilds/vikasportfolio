import fs from "node:fs/promises";
import path from "node:path";

export type ContentKey =
  | "observations"
  | "about"
  | "projects"
  | "favorites";

export interface Observation {
  id: string;
  content: string;
  tag?: string;
  pinned?: boolean;
  visibility: "public" | "private";
  createdAt: string;
  updatedAt?: string;
}

export interface AboutStoryParagraph {
  id: string;
  text: string;
}

export interface AboutContent {
  introText: string;
  contactText: string;
  email: string;
  storyParagraphs: AboutStoryParagraph[];
}

export interface ProjectItem {
  title: string;
  description: string;
  thumbnail: string;
  icon?: string;
  githubUrl?: string;
  liveUrl?: string;
  techStack: string[];
  status: "live" | "building" | "coming-soon";
}

export type FavoriteCategory =
  | "Books"
  | "Movies"
  | "Tools"
  | "Design"
  | "Inspiration"
  | "People"
  | "Fonts"
  | "Products";

export interface FavoriteItem {
  id: string;
  title: string;
  author?: string;
  description: string;
  domain: string;
  url: string;
  category: FavoriteCategory;
  icon?: string;
  ogImage?: string;
  coverImage?: string;
}

export interface ContentTypeMap {
  observations: Observation[];
  about: AboutContent;
  projects: ProjectItem[];
  favorites: FavoriteItem[];
}

const CONTENT_DIR = path.join(process.cwd(), "src", "data", "content");

function getGitHubConfig() {
  const token = process.env.GITHUB_TOKEN?.trim();
  const repo = process.env.GITHUB_REPO?.trim() || "Vikbuilds/vikasportfolio";
  const branch = process.env.GITHUB_BRANCH?.trim() || "main";
  return { token, repo, branch };
}

export function getStorageMode(): "github" | "local" | "unconfigured-prod" {
  const { token } = getGitHubConfig();
  if (token) return "github";
  if (process.env.NODE_ENV === "production") return "unconfigured-prod";
  return "local";
}

async function readLocalContent<K extends ContentKey>(key: K): Promise<ContentTypeMap[K]> {
  const filePath = path.join(CONTENT_DIR, `${key}.json`);
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw) as ContentTypeMap[K];
}

async function readGitHubContent<K extends ContentKey>(
  key: K
): Promise<{ data: ContentTypeMap[K]; sha: string } | null> {
  const { token, repo, branch } = getGitHubConfig();
  if (!token) return null;

  const repoPath = `src/data/content/${key}.json`;
  const url = `https://api.github.com/repos/${repo}/contents/${repoPath}?ref=${encodeURIComponent(branch)}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    return null;
  }

  const json = (await res.json()) as { content?: string; sha?: string };
  if (!json.content || !json.sha) return null;

  const decoded = Buffer.from(json.content, "base64").toString("utf8");
  return {
    data: JSON.parse(decoded) as ContentTypeMap[K],
    sha: json.sha,
  };
}

/**
 * Read content from GitHub (when GITHUB_TOKEN is configured) with local JSON fallback.
 */
export async function readContent<K extends ContentKey>(key: K): Promise<ContentTypeMap[K]> {
  const { token } = getGitHubConfig();
  if (token) {
    try {
      const remote = await readGitHubContent(key);
      if (remote) return remote.data;
    } catch (err) {
      console.error(`[content-store] GitHub read failed for ${key}:`, err);
    }
  }
  return readLocalContent(key);
}

/**
 * Write content to GitHub repository (if GITHUB_TOKEN is set) and local file (if writable).
 */
export async function writeContent<K extends ContentKey>(
  key: K,
  data: ContentTypeMap[K],
  commitMessage?: string
): Promise<{ mode: "github" | "local" }> {
  const serialized = JSON.stringify(data, null, 2) + "\n";
  const { token, repo, branch } = getGitHubConfig();

  if (token) {
    const repoPath = `src/data/content/${key}.json`;
    const existing = await readGitHubContent(key);

    const putUrl = `https://api.github.com/repos/${repo}/contents/${repoPath}`;
    const body: Record<string, string> = {
      message: commitMessage || `chore(admin): update ${key} content`,
      content: Buffer.from(serialized, "utf8").toString("base64"),
      branch,
    };
    if (existing?.sha) {
      body.sha = existing.sha;
    }

    const res = await fetch(putUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`GitHub API write failed (${res.status}): ${errText}`);
    }

    // Best-effort local sync in dev environments
    try {
      const filePath = path.join(CONTENT_DIR, `${key}.json`);
      await fs.writeFile(filePath, serialized, "utf8");
    } catch {
      // Expected on read-only serverless filesystems (e.g., Vercel)
    }

    return { mode: "github" };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "GITHUB_TOKEN is not configured. Add GITHUB_TOKEN to your environment variables to save edits in production."
    );
  }

  const filePath = path.join(CONTENT_DIR, `${key}.json`);
  await fs.mkdir(CONTENT_DIR, { recursive: true });
  await fs.writeFile(filePath, serialized, "utf8");
  return { mode: "local" };
}

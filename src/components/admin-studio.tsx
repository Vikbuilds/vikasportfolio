"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Pin, Trash2, Pencil, Check, X, Lock } from "lucide-react";
import type {
  AboutContent,
  FavoriteCategory,
  FavoriteItem,
  Observation,
  ProjectItem,
} from "@/lib/content-store";

type TabKey = "observations" | "about" | "projects" | "favorites";

const FAVORITE_CATEGORIES: FavoriteCategory[] = [
  "Books",
  "Movies",
  "Tools",
  "Design",
  "Inspiration",
  "People",
  "Fonts",
  "Products",
];

export function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        router.refresh();
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Invalid credentials");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[85vh] w-full max-w-sm flex-col justify-center px-5 py-12">
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Admin
          </h1>
          <p className="text-xs text-muted-foreground">
            Enter your password to manage portfolio content.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative flex items-center">
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              autoFocus
              className="w-full border-b border-border/60 bg-transparent py-2.5 pr-9 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/40 focus:border-foreground focus:outline-none transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-0 text-muted-foreground/60 hover:text-foreground cursor-pointer p-1"
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <div className="flex items-center justify-between pt-2">
            <Link
              href="/"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Back
            </Link>
            <button
              type="submit"
              disabled={loading || !password}
              className="rounded-lg bg-foreground px-4 py-2 text-xs font-medium text-background hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
            >
              {loading ? "Signing in..." : "Unlock"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

export function AdminStudio({
  initialObservations,
  initialAbout,
  initialProjects,
  initialFavorites,
  storageMode,
}: {
  initialObservations: Observation[];
  initialAbout: AboutContent;
  initialProjects: ProjectItem[];
  initialFavorites: FavoriteItem[];
  storageMode: "github" | "local" | "unconfigured-prod";
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("observations");
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  // Observations state
  const [observations, setObservations] = useState<Observation[]>(initialObservations);
  const [newObsText, setNewObsText] = useState("");
  const [newObsVisibility, setNewObsVisibility] = useState<"public" | "private">("public");
  const [newObsPinned, setNewObsPinned] = useState(false);
  const [editingObsId, setEditingObsId] = useState<string | null>(null);
  const [editingObsText, setEditingObsText] = useState("");

  // Other sections
  const [about, setAbout] = useState<AboutContent>(initialAbout);
  const [projects, setProjects] = useState<ProjectItem[]>(initialProjects);
  const [favorites, setFavorites] = useState<FavoriteItem[]>(initialFavorites);
  const [projectUrlInput, setProjectUrlInput] = useState("");
  const [favoriteUrlInput, setFavoriteUrlInput] = useState("");
  const [favoriteCategoryInput, setFavoriteCategoryInput] =
    useState<FavoriteCategory>("Tools");
  const [fetchingUrl, setFetchingUrl] = useState(false);

  const notify = (type: "ok" | "err", text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => {
      setStatusMsg((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.refresh();
  };

  const handleAddObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newObsText.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/observations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: newObsText,
          visibility: newObsVisibility,
          pinned: newObsPinned,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to log observation");
      setObservations(data.observations);
      setNewObsText("");
      setNewObsPinned(false);
      notify("ok", "Logged.");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Error saving");
    } finally {
      setSaving(false);
    }
  };

  const handlePatchObservation = async (
    id: string,
    patch: Partial<Pick<Observation, "content" | "tag" | "visibility" | "pinned">>
  ) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/observations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update");
      setObservations(data.observations);
      setEditingObsId(null);
      notify("ok", "Updated.");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Error updating");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteObservation = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/observations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      setObservations(data.observations);
      notify("ok", "Deleted.");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Error deleting");
    } finally {
      setSaving(false);
    }
  };

  const saveSection = async (
    section: "about" | "projects" | "favorites",
    payload: unknown
  ) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, data: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to save ${section}`);
      notify("ok", `Saved (${data.mode}).`);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const fetchLinkMetadata = async (url: string) => {
    const res = await fetch("/api/admin/fetch-meta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not fetch link metadata");
    return data as {
      title: string;
      description: string;
      domain: string;
      url: string;
      author?: string;
      icon?: string;
      ogImage?: string;
    };
  };

  const handleAddProjectFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectUrlInput.trim() || fetchingUrl) return;
    setFetchingUrl(true);
    try {
      const meta = await fetchLinkMetadata(projectUrlInput);
      const next: ProjectItem[] = [
        {
          title: meta.title || meta.domain,
          description: meta.description || "",
          thumbnail: meta.icon || meta.ogImage || "/projects/craked.png",
          icon: meta.icon || meta.ogImage || "/projects/craked.png",
          liveUrl: meta.url,
          techStack: [],
          status: "live",
        },
        ...projects,
      ];
      setProjects(next);
      setProjectUrlInput("");
      notify("ok", `Fetched ${meta.domain}. Click Save Projects to publish.`);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Fetch failed");
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleAddFavoriteFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!favoriteUrlInput.trim() || fetchingUrl) return;
    setFetchingUrl(true);
    try {
      const meta = await fetchLinkMetadata(favoriteUrlInput);
      const slug = (meta.title || meta.domain)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const next: FavoriteItem[] = [
        {
          id: `${slug || "fav"}-${Date.now().toString(36)}`,
          title: meta.title || meta.domain,
          author: meta.author,
          description: meta.description || "",
          domain: meta.domain,
          url: meta.url,
          category: favoriteCategoryInput,
          icon: meta.icon,
          ogImage: meta.ogImage,
          coverImage: meta.ogImage,
        },
        ...favorites,
      ];
      setFavorites(next);
      setFavoriteUrlInput("");
      notify("ok", `Fetched ${meta.domain}. Click Save Favorites to publish.`);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Fetch failed");
    } finally {
      setFetchingUrl(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-24 pt-8 space-y-8">
      {/* Minimal Header */}
      <header className="flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Admin
          </h1>
          <span className="font-mono text-[11px] text-muted-foreground/60">
            {storageMode === "github"
              ? "github"
              : storageMode === "local"
              ? "local"
              : "no-github-token"}
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground transition-colors">
            Site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      {storageMode === "unconfigured-prod" && (
        <p className="text-xs text-amber-500/90">
          Add <code>GITHUB_TOKEN</code> in Vercel to save phone edits in production.
        </p>
      )}

      {statusMsg && (
        <div
          className={`text-xs font-mono ${
            statusMsg.type === "ok" ? "text-emerald-500" : "text-red-500"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Minimal Underline Tabs */}
      <nav className="flex items-center gap-5 overflow-x-auto scrollbar-none border-b border-border/30">
        {(
          [
            { key: "observations", label: "Observations" },
            { key: "about", label: "About" },
            { key: "projects", label: "Projects" },
            { key: "favorites", label: "Favorites" },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`shrink-0 pb-2.5 text-xs font-medium transition-colors cursor-pointer border-b-2 -mb-px ${
                active
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground/70 hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: OBSERVATIONS */}
      {activeTab === "observations" && (
        <section className="space-y-8">
          <form onSubmit={handleAddObservation} className="space-y-3">
            <textarea
              rows={3}
              value={newObsText}
              onChange={(e) => setNewObsText(e.target.value)}
              placeholder="Write an observation..."
              className="w-full border-b border-border/40 bg-transparent py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/40 focus:border-foreground/60 focus:outline-none resize-none"
            />

            <div className="flex items-center justify-end gap-3 text-xs">
              <button
                type="button"
                onClick={() =>
                  setNewObsVisibility((v) => (v === "public" ? "private" : "public"))
                }
                className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  newObsVisibility === "private"
                    ? "text-amber-500"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {newObsVisibility === "private" && <Lock size={11} />}
                <span>{newObsVisibility}</span>
              </button>

              <button
                type="button"
                onClick={() => setNewObsPinned((v) => !v)}
                className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  newObsPinned
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Pin size={11} />
                <span>{newObsPinned ? "pinned" : "pin"}</span>
              </button>

              <button
                type="submit"
                disabled={saving || !newObsText.trim()}
                className="rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background hover:opacity-90 disabled:opacity-40 cursor-pointer"
              >
                {saving ? "..." : "Log"}
              </button>
            </div>
          </form>

          <div className="divide-y divide-border/25">
            {observations.map((obs) => {
              const isEditing = editingObsId === obs.id;
              return (
                <div key={obs.id} className="py-4 first:pt-0 space-y-2">
                  {isEditing ? (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        value={editingObsText}
                        onChange={(e) => setEditingObsText(e.target.value)}
                        className="w-full border-b border-border/60 bg-transparent py-1.5 text-base sm:text-sm text-foreground focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => setEditingObsId(null)}
                          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <X size={12} /> cancel
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handlePatchObservation(obs.id, {
                              content: editingObsText,
                            })
                          }
                          className="inline-flex items-center gap-1 text-foreground font-medium cursor-pointer"
                        >
                          <Check size={12} /> save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                        {obs.content}
                      </p>

                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground/60">
                        <span>{new Date(obs.createdAt).toLocaleDateString()}</span>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              handlePatchObservation(obs.id, {
                                visibility:
                                  obs.visibility === "public" ? "private" : "public",
                              })
                            }
                            className={`cursor-pointer transition-colors ${
                              obs.visibility === "private"
                                ? "text-amber-500"
                                : "hover:text-foreground"
                            }`}
                          >
                            {obs.visibility}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handlePatchObservation(obs.id, { pinned: !obs.pinned })
                            }
                            className={`cursor-pointer transition-colors ${
                              obs.pinned ? "text-foreground" : "hover:text-foreground"
                            }`}
                          >
                            {obs.pinned ? "pinned" : "pin"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingObsId(obs.id);
                              setEditingObsText(obs.content);
                            }}
                            aria-label="Edit"
                            className="hover:text-foreground cursor-pointer"
                          >
                            <Pencil size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteObservation(obs.id)}
                            aria-label="Delete"
                            className="hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: ABOUT */}
      {activeTab === "about" && (
        <section className="space-y-6">
          <div className="space-y-1">
            <label className="font-mono text-[11px] text-muted-foreground/70">
              intro
            </label>
            <textarea
              rows={3}
              value={about.introText}
              onChange={(e) => setAbout({ ...about, introText: e.target.value })}
              className="w-full border-b border-border/40 bg-transparent py-2 text-base sm:text-sm text-foreground focus:border-foreground/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-mono text-[11px] text-muted-foreground/70">
                contact prompt
              </label>
              <input
                type="text"
                value={about.contactText}
                onChange={(e) => setAbout({ ...about, contactText: e.target.value })}
                className="w-full border-b border-border/40 bg-transparent py-1.5 text-base sm:text-sm text-foreground focus:border-foreground/60 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-mono text-[11px] text-muted-foreground/70">
                email
              </label>
              <input
                type="email"
                value={about.email}
                onChange={(e) => setAbout({ ...about, email: e.target.value })}
                className="w-full border-b border-border/40 bg-transparent py-1.5 text-base sm:text-sm text-foreground focus:border-foreground/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-2">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[11px] text-muted-foreground/70">
                wanna know more? story
              </label>
              <span className="font-mono text-[10px] text-muted-foreground/50">
                blank line = new paragraph
              </span>
            </div>
            <textarea
              rows={12}
              value={about.storyParagraphs.map((p) => p.text).join("\n\n")}
              onChange={(e) => {
                const chunks = e.target.value.split(/\n{2,}/);
                setAbout({
                  ...about,
                  storyParagraphs: chunks.map((text, idx) => ({
                    id: about.storyParagraphs[idx]?.id || `para-${idx + 1}`,
                    text,
                  })),
                });
              }}
              placeholder="Write your story here. Separate paragraphs with a blank line..."
              className="w-full border-b border-border/40 bg-transparent py-2 text-base sm:text-sm leading-relaxed text-foreground focus:border-foreground/60 focus:outline-none resize-y"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveSection("about", about)}
              className="rounded-lg bg-foreground px-4 py-2 text-xs font-medium text-background hover:opacity-90 disabled:opacity-40 cursor-pointer"
            >
              {saving ? "Saving..." : "Save About"}
            </button>
          </div>
        </section>
      )}

      {/* TAB 3: PROJECTS */}
      {activeTab === "projects" && (
        <section className="space-y-6">
          <form onSubmit={handleAddProjectFromUrl} className="flex items-center gap-3">
            <input
              type="text"
              value={projectUrlInput}
              onChange={(e) => setProjectUrlInput(e.target.value)}
              placeholder="Paste project link (e.g. craked.dev)..."
              className="flex-1 border-b border-border/40 bg-transparent py-1.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/40 focus:border-foreground/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={fetchingUrl || !projectUrlInput.trim()}
              className="shrink-0 rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background hover:opacity-90 disabled:opacity-40 cursor-pointer"
            >
              {fetchingUrl ? "Fetching..." : "Add"}
            </button>
          </form>

          <div className="divide-y divide-border/25">
            {projects.map((proj, idx) => (
              <div key={`${proj.title}-${idx}`} className="py-4 first:pt-0 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    value={proj.title}
                    onChange={(e) => {
                      const next = [...projects];
                      next[idx] = { ...proj, title: e.target.value };
                      setProjects(next);
                    }}
                    placeholder="Project title"
                    className="flex-1 bg-transparent text-sm font-semibold text-foreground focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setProjects(projects.filter((_, i) => i !== idx))}
                    className="text-muted-foreground/60 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <input
                  type="text"
                  value={proj.description}
                  onChange={(e) => {
                    const next = [...projects];
                    next[idx] = { ...proj, description: e.target.value };
                    setProjects(next);
                  }}
                  placeholder="Description"
                  className="w-full bg-transparent text-xs text-muted-foreground focus:text-foreground focus:outline-none"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                  <input
                    type="url"
                    value={proj.liveUrl || ""}
                    onChange={(e) => {
                      const next = [...projects];
                      next[idx] = { ...proj, liveUrl: e.target.value };
                      setProjects(next);
                    }}
                    placeholder="https://..."
                    className="border-b border-border/30 bg-transparent py-1 text-muted-foreground focus:text-foreground focus:outline-none"
                  />
                  <input
                    type="text"
                    value={proj.thumbnail}
                    onChange={(e) => {
                      const next = [...projects];
                      next[idx] = {
                        ...proj,
                        thumbnail: e.target.value,
                        icon: e.target.value,
                      };
                      setProjects(next);
                    }}
                    placeholder="/projects/..."
                    className="border-b border-border/30 bg-transparent py-1 text-muted-foreground focus:text-foreground focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveSection("projects", projects)}
              className="rounded-lg bg-foreground px-4 py-2 text-xs font-medium text-background hover:opacity-90 disabled:opacity-40 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Projects"}
            </button>
          </div>
        </section>
      )}

      {/* TAB 4: FAVORITES */}
      {activeTab === "favorites" && (
        <section className="space-y-6">
          <form onSubmit={handleAddFavoriteFromUrl} className="flex items-center gap-2.5">
            <input
              type="text"
              value={favoriteUrlInput}
              onChange={(e) => setFavoriteUrlInput(e.target.value)}
              placeholder="Paste favorite link..."
              className="flex-1 min-w-0 border-b border-border/40 bg-transparent py-1.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/40 focus:border-foreground/60 focus:outline-none"
            />
            <select
              value={favoriteCategoryInput}
              onChange={(e) =>
                setFavoriteCategoryInput(e.target.value as FavoriteCategory)
              }
              className="bg-background font-mono text-[11px] text-muted-foreground focus:outline-none"
            >
              {FAVORITE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={fetchingUrl || !favoriteUrlInput.trim()}
              className="shrink-0 rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background hover:opacity-90 disabled:opacity-40 cursor-pointer"
            >
              {fetchingUrl ? "Fetching..." : "Add"}
            </button>
          </form>

          <div className="divide-y divide-border/25">
            {favorites.map((fav, idx) => (
              <div key={fav.id} className="py-4 first:pt-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={fav.title}
                    onChange={(e) => {
                      const next = [...favorites];
                      next[idx] = { ...fav, title: e.target.value };
                      setFavorites(next);
                    }}
                    placeholder="Title"
                    className="flex-1 bg-transparent text-sm font-semibold text-foreground focus:outline-none"
                  />
                  <select
                    value={fav.category}
                    onChange={(e) => {
                      const next = [...favorites];
                      next[idx] = {
                        ...fav,
                        category: e.target.value as FavoriteCategory,
                      };
                      setFavorites(next);
                    }}
                    className="bg-background font-mono text-[11px] text-muted-foreground focus:outline-none"
                  >
                    {FAVORITE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setFavorites(favorites.filter((_, i) => i !== idx))}
                    className="text-muted-foreground/60 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <input
                  type="text"
                  value={fav.description}
                  onChange={(e) => {
                    const next = [...favorites];
                    next[idx] = { ...fav, description: e.target.value };
                    setFavorites(next);
                  }}
                  placeholder="Quote or description"
                  className="w-full bg-transparent text-xs text-muted-foreground focus:text-foreground focus:outline-none"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                  <input
                    type="url"
                    value={fav.url}
                    onChange={(e) => {
                      const next = [...favorites];
                      next[idx] = { ...fav, url: e.target.value };
                      setFavorites(next);
                    }}
                    placeholder="https://..."
                    className="border-b border-border/30 bg-transparent py-1 text-muted-foreground focus:text-foreground focus:outline-none"
                  />
                  <input
                    type="text"
                    value={fav.author || ""}
                    onChange={(e) => {
                      const next = [...favorites];
                      next[idx] = { ...fav, author: e.target.value };
                      setFavorites(next);
                    }}
                    placeholder="Author (optional)"
                    className="border-b border-border/30 bg-transparent py-1 text-muted-foreground focus:text-foreground focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveSection("favorites", favorites)}
              className="rounded-lg bg-foreground px-4 py-2 text-xs font-medium text-background hover:opacity-90 disabled:opacity-40 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Favorites"}
            </button>
          </div>
        </section>
      )}

    </main>
  );
}

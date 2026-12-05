"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Pin, Search, Lock, Settings2 } from "lucide-react";
import type { Observation } from "@/lib/content-store";

function formatObservationDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ObservationsClient({
  observations,
  isAdmin,
}: {
  observations: Observation[];
  isAdmin: boolean;
}) {
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = useMemo(() => {
    const sorted = [...observations].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const q = searchQuery.trim().toLowerCase();
    return sorted.filter((item) => !q || item.content.toLowerCase().includes(q));
  }, [observations, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="flex items-start justify-between gap-4"
      >
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground font-(family-name:--font-schibsted)">
            Observations
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Field notes, small realizations, and unfiltered thoughts logged along the way.
          </p>
        </div>

        {isAdmin && (
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 shrink-0 rounded-xl border border-border/60 bg-muted/30 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors"
          >
            <Settings2 size={13} />
            <span>Edit</span>
          </Link>
        )}
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.08, ease: "easeOut" }}
        className="border-b border-border/40 pb-4"
      >
        <div className="relative flex items-center">
          <Search
            size={15}
            className="absolute left-3 text-muted-foreground/60 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search observations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-border/50 bg-muted/20 pl-9 pr-4 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-border focus:bg-background focus:outline-none transition-all duration-200"
          />
        </div>
      </motion.div>

      {/* Minimal Observations List */}
      <div className="divide-y divide-border/30">
        <AnimatePresence mode="popLayout">
          {filtered.length > 0 ? (
            filtered.map((item, index) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{
                  duration: 0.25,
                  delay: Math.min(index * 0.03, 0.18),
                  ease: "easeOut",
                }}
                className="py-4 first:pt-1 space-y-2"
              >
                <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                  {item.content}
                </p>

                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground/60">
                  <span>{formatObservationDate(item.createdAt)}</span>

                  <div className="flex items-center gap-2">
                    {item.visibility === "private" && (
                      <span className="inline-flex items-center gap-1 text-amber-500/80">
                        <Lock size={11} />
                        <span>private</span>
                      </span>
                    )}
                    {item.pinned && (
                      <span className="inline-flex items-center gap-1 text-muted-foreground/70">
                        <Pin size={10} />
                      </span>
                    )}
                  </div>
                </div>
              </motion.article>
            ))
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-12 text-center text-sm text-muted-foreground"
            >
              No observations found.
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Pin } from "lucide-react";
import type { Observation } from "@/lib/content-store";

function formatShortDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function ObservationsPreview({ items }: { items: Observation[] }) {
  const topItems = [...items]
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .slice(0, 3);

  return (
    <section id="observations" className="space-y-4 scroll-mt-24">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="flex items-end justify-between gap-4"
      >
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Observations
          </h2>
          <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
            Short field notes and thoughts logged along the way.
          </p>
        </div>

        <Link
          href="/observations"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors shrink-0 group"
        >
          <span>View all</span>
          <ArrowUpRight
            size={12}
            className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </Link>
      </motion.div>

      <div className="space-y-0.5">
        {topItems.length > 0 ? (
          topItems.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.3, delay: index * 0.05, ease: "easeOut" }}
            >
              <Link
                href="/observations"
                className="flex items-baseline justify-between gap-4 py-2 px-3 -mx-3 rounded-xl transition-colors duration-150 hover:bg-muted/40 group"
              >
                <p className="text-sm text-foreground/85 group-hover:text-foreground leading-relaxed line-clamp-1 min-w-0 flex-1">
                  {item.content}
                </p>

                <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] text-muted-foreground/60">
                  {item.pinned && <Pin size={10} className="text-muted-foreground/60" />}
                  <span>{formatShortDate(item.createdAt)}</span>
                </div>
              </Link>
            </motion.div>
          ))
        ) : (
          <p className="text-xs text-muted-foreground">No observations logged yet.</p>
        )}
      </div>
    </section>
  );
}

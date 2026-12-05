"use client";

import React, { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { LocationPopover } from "@/components/location-popover";
import type { AboutContent } from "@/lib/content-store";
import defaultAbout from "@/data/content/about.json";

function isSafeLinkUrl(url: string): boolean {
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Renders rich story text supporting [[Label|url|optionalIcon]] and **bold** tokens safely.
 */
function renderRichText(text: string): React.ReactNode[] {
  const tokenRegex = /(\[\[[^\]]+\]\]|\*\*[^*]+\*\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith("[[") && part.endsWith("]]")) {
      const inner = part.slice(2, -2);
      const [label, url, icon] = inner.split("|");
      if (label && url && isSafeLinkUrl(url)) {
        return (
          <a
            key={idx}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-foreground font-medium underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-foreground transition-colors group cursor-pointer"
          >
            {icon && isSafeLinkUrl(icon) && (
              <Image
                src={icon}
                alt={`${label} Logo`}
                width={16}
                height={16}
                className="h-4 w-4 rounded-xs object-cover shrink-0 border border-border/40 inline-block"
              />
            )}
            <span>{label}</span>
          </a>
        );
      }
      return <span key={idx}>{label || part}</span>;
    }

    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <span key={idx} className="text-foreground font-medium">
          {part.slice(2, -2)}
        </span>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function About({ content }: { content?: AboutContent }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const data = content || (defaultAbout as AboutContent);

  return (
    <motion.section
      className="space-y-3.5"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1, ease: "easeOut" }}
    >
      <p className="text-sm leading-relaxed text-muted-foreground font-normal">
        {data.introText}{" "}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="inline-flex items-center gap-0.5 text-foreground underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-foreground transition-colors cursor-pointer"
          aria-expanded={isExpanded}
        >
          <span>{isExpanded ? "Hide story" : "Wanna know more?"}</span>
          <ChevronDown
            size={12}
            className={`transition-transform duration-300 ${
              isExpanded ? "rotate-180" : "text-muted-foreground"
            }`}
          />
        </button>
      </p>
      <p className="text-sm leading-relaxed text-muted-foreground font-normal">
        {data.contactText}{" "}
        <a
          href={`mailto:${data.email}`}
          className="text-foreground underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-foreground transition-colors"
        >
          Say hello
        </a>
        , or meet me in <LocationPopover />.
      </p>

      {/* Animated Story Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2 border-l-2 border-primary/20 pl-4 space-y-3.5 py-1">
              {data.storyParagraphs.map((paragraph, index) => (
                <motion.p
                  key={paragraph.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: index * 0.07,
                    ease: "easeOut",
                  }}
                  className="text-sm leading-relaxed text-muted-foreground font-normal"
                >
                  {renderRichText(paragraph.text)}
                </motion.p>
              ))}

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: data.storyParagraphs.length * 0.07 + 0.1 }}
                className="pt-1"
              >
                <button
                  onClick={() => setIsExpanded(false)}
                  className="text-xs font-medium text-muted-foreground/70 hover:text-foreground transition-colors cursor-pointer"
                >
                  ↑ Collapse story
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

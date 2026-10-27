"use client";

/**
 * The sticky nav.
 *
 * It has two skins, because the page has two surfaces: it wears the stage
 * while screen one is under it and paper from there down, and it crosses over
 * in 150ms. Its only other state is a hairline shadow once the page has
 * moved, and which section link is current.
 *
 * Nothing here watches the scrollbar for effect. Both observers answer a
 * question the nav has about itself.
 */

import Link from "next/link";
import { useEffect, useState } from "react";

import { NAV, ROUTES } from "@/lib/copy/landing";
import { btnPrimary, btnStagePrimary, btnStageText, btnText } from "./ui";

export function Nav(): React.ReactElement {
  const [scrolled, setScrolled] = useState(false);
  const [onStage, setOnStage] = useState(true);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The stage owns the nav until its last pixel passes under it.
  useEffect(() => {
    const stage = document.getElementById("lp-stage");
    if (!stage) return;
    const io = new IntersectionObserver(
      ([entry]) => setOnStage(entry.isIntersecting),
      { rootMargin: "-64px 0px 0px 0px", threshold: 0 },
    );
    io.observe(stage);
    return () => io.disconnect();
  }, []);

  // The current section is whichever one crosses a band above the middle of
  // the viewport. Between sections, nothing is current.
  useEffect(() => {
    const inBand = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inBand.add(entry.target.id);
          else inBand.delete(entry.target.id);
        }
        setActive(NAV.links.find((l) => inBand.has(l.id))?.id ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const link of NAV.links) {
      const el = document.getElementById(link.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);

  return (
    <header
      className={[
        "sticky top-0 z-40 h-16 transition-[background-color,box-shadow,color] duration-150 ease-lp",
        onStage
          ? "lp-on-dark bg-[color-mix(in_srgb,var(--lp-stage)_88%,transparent)] text-[var(--lp-stage-ink)] backdrop-blur-[8px]"
          : "bg-[color-mix(in_srgb,var(--lp-paper)_92%,transparent)] text-lp-ink backdrop-blur-[8px]",
        scrolled && !onStage ? "shadow-lp-nav" : "",
      ].join(" ")}
    >
      <div className="mx-auto flex h-full w-full max-w-[1200px] items-center gap-4 px-5 md:px-6">
        <Link href="/" className="shrink-0 rounded-sm" aria-label={NAV.home}>
          {/* biome-ignore lint/performance/noImgElement: a 2KB SVG wordmark gains nothing from the image optimiser. */}
          <img
            src={
              onStage
                ? "/brand/wordmark/logo-light.svg"
                : "/brand/wordmark/logo-dark.svg"
            }
            alt=""
            className="h-7 w-auto"
          />
        </Link>

        <nav
          aria-label="Sections"
          className="mx-auto hidden items-center gap-7 md:flex"
        >
          {NAV.links.map((link) => {
            const on = active === link.id;
            return (
              <a
                key={link.id}
                href={`#${link.id}`}
                aria-current={on ? "true" : undefined}
                className={[
                  "relative rounded-sm py-1 text-lp-body-sm transition-colors duration-150 ease-lp",
                  onStage
                    ? on
                      ? "text-[var(--lp-stage-ink)]"
                      : "text-[var(--lp-stage-body)] hover:text-[var(--lp-stage-ink)]"
                    : on
                      ? "text-lp-ink"
                      : "text-lp-ink-body hover:text-lp-ink",
                ].join(" ")}
              >
                {link.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-1.5 h-0.5 rounded-full bg-lp-primary transition-opacity duration-150 ${on ? "opacity-100" : "opacity-0"}`}
                  style={
                    onStage && on ? { background: "var(--lp-night-mute)" } : {}
                  }
                />
              </a>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <Link
            href={ROUTES.signIn}
            className={onStage ? btnStageText : btnText}
          >
            {NAV.signIn}
          </Link>
          <Link
            href={ROUTES.start}
            className={onStage ? btnStagePrimary : btnPrimary}
          >
            {NAV.start}
          </Link>
        </div>
      </div>
    </header>
  );
}

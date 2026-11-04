"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { leaveDevicePref } from "@/components/dream/dream-scope";

export function ThemeToggle(): React.ReactElement {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const meta = document.querySelector('meta[name="theme-color"]');
    const background = getComputedStyle(document.documentElement)
      .getPropertyValue("--bg")
      .trim();
    meta?.setAttribute(
      "content",
      background || (resolvedTheme === "dark" ? "#0f111b" : "#fcf8f3"),
    );
  }, [mounted, resolvedTheme]);

  const isDark = mounted && resolvedTheme === "dark";
  const activeClass = "bg-primary-tint text-primary shadow-sm";
  const inactiveClass = "text-text-faint hover:bg-hover hover:text-foreground";

  return (
    <fieldset className="inline-flex items-center gap-0.5 rounded-full border border-border-strong bg-surface-2 p-1">
      <legend className="sr-only">Color theme</legend>
      <button
        type="button"
        aria-label="Use light theme"
        aria-pressed={mounted && !isDark}
        onClick={() => {
          leaveDevicePref();
          setTheme("light");
        }}
        className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${isDark ? inactiveClass : activeClass}`}
      >
        <Sun size={15} strokeWidth={1.8} />
      </button>
      <button
        type="button"
        aria-label="Use dark theme"
        aria-pressed={isDark}
        onClick={() => {
          leaveDevicePref();
          setTheme("dark");
        }}
        className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${isDark ? activeClass : inactiveClass}`}
      >
        <Moon size={15} strokeWidth={1.8} />
      </button>
    </fieldset>
  );
}

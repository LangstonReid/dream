"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { useTheme } from "next-themes";
import { useEffect } from "react";

import type { ThemeProviderProps } from "next-themes";

function ThemeEffects(): null {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (!resolvedTheme) return;

    const faviconHref =
      resolvedTheme === "dark"
        ? "/brand/icon/icon-light.svg"
        : "/brand/icon/icon-dark.svg";
    const faviconLinks = document.querySelectorAll<HTMLLinkElement>(
      'link[rel~="icon"], link[rel="shortcut icon"]',
    );

    if (faviconLinks.length === 0) {
      const favicon = document.createElement("link");
      favicon.rel = "icon";
      favicon.href = faviconHref;
      document.head.appendChild(favicon);
      return;
    }

    faviconLinks.forEach((link) => {
      link.href = faviconHref;
    });
  }, [resolvedTheme]);

  return null;
}

export function ThemeProvider({
  children,
  ...props
}: ThemeProviderProps): React.ReactElement {
  return (
    <NextThemesProvider
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
      {...props}
    >
      <ThemeEffects />
      {children}
    </NextThemesProvider>
  );
}

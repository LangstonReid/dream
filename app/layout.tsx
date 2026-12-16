import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import { dreamFontClass } from "@/components/dream/dream-fonts";
import { AuthProvider } from "@/lib/providers/auth-provider";
import { QueryProvider } from "@/lib/providers/query-provider";
import { ThemeProvider } from "@/lib/providers/theme-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: "Dream",
  description: "Dream, Know who you should meet.",
  icons: {
    icon: [{ url: "/brand/icon/icon-dark.svg", type: "image/svg+xml" }],
    shortcut: "/brand/icon/icon-dark.svg",
  },
};

export const viewport = {
  maximumScale: 1, // Disable auto-zoom on mobile Safari
};

const anticDidone = localFont({
  src: "./fonts/AnticDidone-Regular.ttf",
  display: "swap",
  variable: "--font-antic-didone",
  weight: "400",
});

const openSans = localFont({
  src: "./fonts/OpenSans-Variable.ttf",
  display: "swap",
  variable: "--font-open-sans",
  weight: "300 800",
});

const LIGHT_THEME_COLOR = "#FCF8F3";
const THEME_COLOR_SCRIPT = `\
(function() {
  var meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', '${LIGHT_THEME_COLOR}');
})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.ReactElement {
  return (
    <html
      className={`${anticDidone.variable} ${openSans.variable} ${dreamFontClass}`}
      // `next-themes` injects an extra classname to the body element to avoid
      // visual flicker before hydration. Hence the `suppressHydrationWarning`
      // prop is necessary to avoid the React hydration mismatch warning.
      // https://github.com/pacocoursey/next-themes?tab=readme-ov-file#with-app
      lang="en"
      suppressHydrationWarning
    >
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: "Required"
          dangerouslySetInnerHTML={{
            __html: THEME_COLOR_SCRIPT,
          }}
        />
      </head>
      <body className="antialiased">
        <QueryProvider>
          <AuthProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="light"
              disableTransitionOnChange
            >
              <Toaster position="top-center" richColors />
              {children}
            </ThemeProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

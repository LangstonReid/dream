import localFont from "next/font/local";

/**
 * Dream brand type. Bodoni Moda for display (greeting, sign-in title,
 * handoff line, event names) and Instrument Sans for everything else.
 * Loaded locally so builds never depend on a fonts CDN.
 */
export const bodoni = localFont({
  src: [
    {
      path: "../../app/fonts/bodoni-moda-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../app/fonts/bodoni-moda-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../app/fonts/bodoni-moda-latin-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-bodoni",
  display: "swap",
});

export const instrument = localFont({
  src: [
    {
      path: "../../app/fonts/instrument-sans-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../app/fonts/instrument-sans-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../app/fonts/instrument-sans-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../app/fonts/instrument-sans-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-instrument",
  display: "swap",
});

export const dreamFontClass = `${bodoni.variable} ${instrument.variable}`;

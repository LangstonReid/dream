/**
 * The frame around every account screen (sign in, create account, set
 * password): wordmark left, theme switch and "Start a pilot" right, and either
 * one centred column or, with `wide`, a form beside the harp.
 *
 * Wrapped in `DreamScope`, so these screens wear the person's own light, dark
 * or device theme, never an organizer's.
 */

import Link from "next/link";

import { Harp } from "@/components/organisms/onboarding/harp";
import { account } from "@/lib/copy/account";

import { DreamScope, Wordmark } from "./dream-scope";
import { ThemeSwitch } from "./theme-switch";

export function AccountShell({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  /** Two columns (form and harp) rather than one centred form. */
  wide?: boolean;
}): React.ReactElement {
  return (
    <DreamScope className="flex min-h-screen flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5 sm:px-10">
        <Link href="/" className="rounded-sm" aria-label="Dream home page">
          <Wordmark />
        </Link>
        <div className="flex items-center gap-4">
          <ThemeSwitch />
          <Link
            href="/start"
            className="rounded-sm text-[14px] font-semibold text-text-dim transition-colors hover:text-foreground"
          >
            {account.signin.start_pilot}
          </Link>
        </div>
      </header>
      <main
        className={
          wide
            ? "flex min-h-0 flex-1"
            : "flex flex-1 items-start justify-center px-5 py-14 sm:items-center sm:py-10"
        }
      >
        {children}
      </main>
    </DreamScope>
  );
}

/**
 * An account screen with the harp beside it: copy and form on the left, the
 * harp, Dream's signature, on the right, playing softly while the person
 * waits. The harp drops away on narrow screens.
 */
export function AccountSplit({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <AccountShell wide>
      <div className="grid w-full grid-cols-1 items-center gap-10 px-5 py-12 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] min-[900px]:gap-6 min-[900px]:py-6 min-[900px]:pr-6 min-[900px]:pl-[72px]">
        <div className="mx-auto w-full max-w-[400px] min-[900px]:mx-0">
          {children}
        </div>
        <div className="hidden w-full max-w-[min(760px,calc(100vh-220px))] justify-self-end min-[900px]:block">
          <Harp decorative />
        </div>
      </div>
    </AccountShell>
  );
}

/** The small uppercase voice every Dream surface shares. */
export const sectionLabel =
  "text-[10px] font-semibold uppercase tracking-[0.14em] text-text-faint";

export const fieldClass =
  "block w-full rounded-sm border border-border-strong bg-white2 px-4 py-3 text-[16px] text-foreground outline-none transition-colors placeholder:text-text-faint focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 read-only:bg-surface-2 read-only:text-text-dim";

export const primaryButton =
  "acc-press inline-flex min-h-12 items-center justify-center gap-2 rounded-sm bg-primary px-6 text-[16px] font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export const ghostButton =
  "acc-press inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border border-border-strong bg-transparent px-6 text-[15px] font-semibold text-foreground transition hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export const textLink =
  "rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** Screen title, as the client's account screens set it. */
export const titleClass =
  "font-heading text-[clamp(2.6rem,5vw,3.6rem)] leading-[1.02] tracking-tight text-heading";

export const ledeClass = "text-[17px] leading-[1.6] text-text-dim";

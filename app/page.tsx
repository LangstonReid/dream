import { ArrowRight, LockKeyhole, Users } from "lucide-react";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DrawingCanvas } from "@/components/atoms/drawing-canvas/drawing-canvas";
import { dashboardPathForRole } from "@/lib/home-route";
import { isSupabaseAuthCookie } from "@/lib/supabase/auth-cookies";
import { createClient } from "@/lib/supabase/server";

const FLOWS = [
  {
    label: "Organizer",
    tone: "primary",
    description:
      "Create an event, white-label it, invite your roster, and watch matches bloom.",
    href: "/register",
    cta: "Create organizer account",
    icon: Users,
  },
  {
    label: "Super Admin",
    tone: "heading",
    description:
      "See the whole network: organizers, events, attendees, and the matching engine.",
    href: "/sign-in",
    cta: "Admin sign in",
    icon: LockKeyhole,
  },
] as const;

const FLOW_TONE_CLASSES = {
  primary: {
    icon: "bg-primary/10 text-primary",
    action: "bg-primary text-primary-foreground focus-visible:outline-primary",
  },
  heading: {
    icon: "bg-heading/10 text-heading",
    action: "bg-heading text-background focus-visible:outline-heading",
  },
} as const;

export default async function Home(): Promise<React.ReactElement> {
  const cookieStore = cookies();
  const hasAuthCookie = (await cookieStore)
    .getAll()
    .some((cookie) => isSupabaseAuthCookie(cookie.name));

  if (hasAuthCookie) {
    const supabase = createClient(cookieStore);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile, error: profileError } = await supabase
        .from("users_profiles")
        .select("user_role")
        .eq("id", user.id)
        .maybeSingle<{ user_role: string | null }>();

      if (profileError) {
        console.error("Unable to resolve homepage redirect role", {
          userId: user.id,
          error: profileError.message,
        });
      } else {
        const dashboardPath = dashboardPathForRole(profile?.user_role);

        if (dashboardPath) redirect(dashboardPath);
      }
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <DrawingCanvas />
      <header className="fixed left-0 right-0 top-0 z-30 flex h-[72px] items-center border-b border-border bg-surface px-5 sm:px-8">
        <Link
          href="/"
          className="flex items-center no-underline"
          aria-label="Dream home"
        >
          <Image
            src="/brand/wordmark/logo-dark.svg"
            alt="Dream"
            width={423}
            height={103}
            className="h-10 w-auto dark:hidden"
          />
          <Image
            src="/brand/wordmark/logo-light.svg"
            alt="Dream"
            width={423}
            height={103}
            className="hidden h-10 w-auto dark:block"
          />
        </Link>
      </header>

      <section className="mx-auto flex min-h-[86vh] w-full max-w-[1180px] flex-col justify-center px-6 pb-12 pt-[112px] text-center sm:px-8 lg:min-h-[82vh]">
        <div className="mx-auto max-w-[700px]">
          <p className="mb-7 text-[13px] font-bold uppercase tracking-[0.2em] text-accent">
            A matchmaking tool for communities
          </p>

          <h1 className="mb-8">
            <Image
              src="/dream-big.png"
              alt="Dream Big"
              width={1920}
              height={1080}
              priority
              className="mx-auto block h-auto w-[min(78vw,520px)] dark:brightness-0 dark:invert"
            />
          </h1>

          <p className="mx-auto mb-10 max-w-[560px] text-[18px] leading-[1.75] text-text-dim">
            The instant matching layer for any community. Submit what people
            need and what they can contribute. Dream finds compatible people and
            makes introductions easier to manage.
          </p>

          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-sm bg-primary px-8 text-[17px] font-bold text-primary-foreground no-underline shadow-sm transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              Create organizer account
              <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
            </Link>
            <Link
              href="/sign-in"
              className="inline-flex min-h-14 items-center justify-center rounded-sm border border-border-strong bg-surface px-7 text-[16px] font-bold text-foreground no-underline transition hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-[1180px] grid-cols-1 gap-6 px-6 pb-24 sm:px-8 md:grid-cols-2">
        {FLOWS.map((flow) => {
          const Icon = flow.icon;
          const toneClasses = FLOW_TONE_CLASSES[flow.tone];
          return (
            <article
              key={flow.label}
              className="flex min-h-[238px] flex-col rounded-lg border border-border bg-surface p-7 shadow-[var(--card-shadow)]"
              style={{ borderTop: `4px solid var(--${flow.tone})` }}
            >
              <div className="mb-4 flex items-center gap-3">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-sm ${toneClasses.icon}`}
                >
                  <Icon
                    size={18}
                    strokeWidth={2}
                    className={toneClasses.icon.split(" ")[1]}
                    aria-hidden="true"
                  />
                </span>
                <h2 className="m-0 text-[21px] font-bold tracking-tight text-heading">
                  {flow.label}
                </h2>
              </div>

              <p className="mb-7 min-h-[58px] text-[15px] leading-7 text-text-dim">
                {flow.description}
              </p>

              <Link
                href={flow.href}
                className={`mt-auto inline-flex min-h-12 items-center justify-center gap-2 rounded-sm px-5 text-[15px] font-bold no-underline transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ${toneClasses.action}`}
              >
                {flow.cta}
                <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </section>

      <section className="mx-auto w-full max-w-[1180px] px-6 pb-16 sm:px-8">
        <div className="border-t border-border pt-7 text-center text-[14px] leading-6 text-text-faint">
          <Users
            className="mx-auto mb-3 text-accent"
            size={18}
            aria-hidden="true"
          />
          Attendees join from the event link shared by their organizer.
          <br />
          Attended a Dream event?{" "}
          <Link
            href="/sign-in"
            className="text-primary no-underline hover:underline"
          >
            Sign in to your Home.
          </Link>
        </div>
      </section>
    </main>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";

import { AccountActions } from "@/components/dream/account-actions";
import { HomeShell } from "@/components/dream/home-shell";
import { SectionLabel } from "@/components/dream/primitives";
import { requirePerson, resolveRoles } from "@/lib/auth/person";
import { home } from "@/lib/copy/home";

/** Name, email, password, sessions. Sign out at the bottom. */
export default async function HomeAccountPage(): Promise<React.ReactElement> {
  const auth = await requirePerson();
  if (!auth.ok) redirect("/sign-in?next=/home/account");
  const roles = await resolveRoles(auth.userId, auth.person.email);
  const p = auth.person;
  const firstName = p.display_name?.split(/\s+/)[0] ?? "";

  return (
    <HomeShell firstName={firstName} isOrganizer={roles.organizer}>
      <h1 className="font-display text-[36px] leading-[1.05] tracking-[-0.01em] text-foreground">
        {home.account.title}
      </h1>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="border border-border bg-surface p-5">
          <SectionLabel>{home.account.profile}</SectionLabel>
          <p className="text-[16px] font-semibold text-foreground">
            {p.display_name ?? "Your name"}
          </p>
          {p.phone ? (
            <p className="mt-1 text-[14px] text-text-dim">{p.phone}</p>
          ) : null}
          <p className="mt-3 text-[13px] text-text-faint">
            Your name and photo for each event are edited inside that event's
            room.
          </p>
        </section>
        <section className="border border-border bg-surface p-5">
          <SectionLabel
            right={
              <span className="dream-label">{home.account.email_soon}</span>
            }
          >
            {home.account.email}
          </SectionLabel>
          <p className="text-[16px] text-foreground">{p.email}</p>
        </section>
        <section className="border border-border bg-surface p-5">
          <SectionLabel>{home.account.password}</SectionLabel>
          <p className="text-[14px] text-text-dim">
            {p.password_set_at
              ? "You sign in with a password. Your email link still works too."
              : "No password yet. You sign in with an emailed link."}
          </p>
          <Link
            href={
              p.password_set_at
                ? "/set-password?mode=reset&next=/home/account"
                : "/set-password?next=/home/account"
            }
            className="mt-3 inline-block text-[14px] font-medium text-primary no-underline hover:underline"
          >
            {p.password_set_at
              ? home.account.change_password
              : home.account.set_password}{" "}
            →
          </Link>
        </section>
        <section className="border border-border bg-surface p-5">
          <SectionLabel>{home.account.sessions}</SectionLabel>
          <AccountActions />
        </section>
      </div>
    </HomeShell>
  );
}

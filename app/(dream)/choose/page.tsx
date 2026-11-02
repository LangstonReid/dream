import Link from "next/link";
import { redirect } from "next/navigation";

import { Wordmark } from "@/components/dream/primitives";
import { getOrganizationId } from "@/lib/auth/event-access";
import { getSessionUser, personForUser, resolveRoles } from "@/lib/auth/person";
import { account, fill } from "@/lib/copy/account";
import { createAdminClient } from "@/lib/supabase/admin";

/** People who organize and attend pick a side here. */
export default async function ChoosePage(): Promise<React.ReactElement> {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?next=/choose");
  const roles = await resolveRoles(user.id, user.email);
  if (!roles.organizer) redirect("/home");
  if (!roles.attendee) redirect("/dashboard");

  const admin = createAdminClient();
  const person = await personForUser(user.id, user.email);
  const organizationId = await getOrganizationId(user.id);
  const [orgEvents, myEvents, myMatches] = await Promise.all([
    admin
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq(
        organizationId ? "organization_id" : "organizer_id",
        organizationId ?? user.id,
      ),
    admin
      .from("event_attendees")
      .select("id", { count: "exact", head: true })
      .eq("person_id", person?.id ?? "")
      .eq("email_verified", true),
    person
      ? admin
          .from("event_attendees")
          .select("id")
          .eq("person_id", person.id)
          .eq("email_verified", true)
          .then(async ({ data }) => {
            const ids = (data ?? []).map((r) => r.id);
            if (!ids.length) return { count: 0 };
            const a = await admin
              .from("matches")
              .select("id", { count: "exact", head: true })
              .or(
                `attendee_a_id.in.(${ids.join(",")}),attendee_b_id.in.(${ids.join(",")})`,
              )
              .neq("status", "deleted");
            return { count: a.count ?? 0 };
          })
      : Promise.resolve({ count: 0 }),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="px-6 py-5 sm:px-10">
        <Wordmark href="/" />
      </header>
      <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col justify-center gap-8 px-6 pb-20">
        <h1 className="font-display text-[44px] leading-[1] tracking-[-0.01em] text-foreground">
          {account.choose.title}
        </h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/dashboard"
            className="dream-stub flex min-h-[160px] flex-col justify-between p-5 pl-7 no-underline"
          >
            <span className="text-[18px] font-semibold text-foreground">
              {account.choose.organizer}
            </span>
            <span className="text-[13px] text-text-dim">
              {fill(account.choose.organizer_meta, { n: orgEvents.count ?? 0 })}
            </span>
          </Link>
          <Link
            href="/home"
            className="dream-stub flex min-h-[160px] flex-col justify-between p-5 pl-7 no-underline"
          >
            <span className="text-[18px] font-semibold text-foreground">
              {account.choose.home}
            </span>
            <span className="text-[13px] text-text-dim">
              {fill(account.choose.home_meta, {
                n: myEvents.count ?? 0,
                m: myMatches.count,
              })}
            </span>
          </Link>
        </div>
      </main>
    </div>
  );
}

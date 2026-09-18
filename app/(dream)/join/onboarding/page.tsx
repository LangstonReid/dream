import { redirect } from "next/navigation";
import { AccountSplit } from "@/components/dream/primitives";
import { StandaloneOnboarding } from "@/components/dream/standalone-onboarding";
import { requirePerson } from "@/lib/auth/person";

/**
 * Standalone onboarding for people who created an account without an invite.
 * Dream branding, the full category list, no room to preview. Entries are
 * person-level until an event adopts them.
 */
export default async function JoinOnboardingPage(): Promise<React.ReactElement> {
  const auth = await requirePerson();
  if (!auth.ok) redirect("/sign-in?next=/join/onboarding");
  return (
    <AccountSplit>
      <StandaloneOnboarding
        firstName={auth.person.display_name?.split(/\s+/)[0] ?? ""}
      />
    </AccountSplit>
  );
}

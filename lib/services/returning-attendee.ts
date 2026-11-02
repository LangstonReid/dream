/**
 * Whether an invite is for someone who already has a Dream account.
 *
 * Every invited address gets a `people` row, so a row alone proves nothing. An
 * account exists once there is an auth user behind it, which happens when
 * someone first finishes onboarding, signs up on dream.inc or signs in.
 */

import { personHasPassword } from "@/lib/auth/person";
import { createAdminClient } from "@/lib/supabase/admin";

export interface ReturningAttendee {
  firstName: string;
  email: string;
  hasPassword: boolean;
}

interface PersonRow {
  display_name: string | null;
  auth_user_id: string | null;
  password_set_at: string | null;
}

export async function findReturningAttendee(
  email: string,
  inviteName: string,
): Promise<ReturningAttendee | null> {
  const address = email.trim().toLowerCase();
  const { data } = await createAdminClient()
    .from("people")
    .select("display_name, auth_user_id, password_set_at")
    .eq("email", address)
    .maybeSingle<PersonRow>();
  if (!data?.auth_user_id) return null;

  const first = (data.display_name ?? inviteName).trim().split(/\s+/)[0];
  return {
    firstName: first || address.split("@")[0],
    email: address,
    hasPassword: await personHasPassword({
      email: address,
      password_set_at: data.password_set_at,
    }),
  };
}

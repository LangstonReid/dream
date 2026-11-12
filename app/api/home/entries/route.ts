import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { flaggedByModeration } from "@/lib/ai/moderation";
import { logActivity, requirePerson } from "@/lib/auth/person";
import { onboarding } from "@/lib/copy/onboarding";
import { createAdminClient } from "@/lib/supabase/admin";

const entrySchema = z.object({
  kind: z.enum(["dream", "give"]),
  description: z.string().trim().min(3).max(600),
  category: z.string().trim().max(60).optional().nullable(),
  tags: z.array(z.string().trim().max(40)).max(10).default([]),
});

const bodySchema = z.object({
  entries: z.array(entrySchema).min(1).max(6),
});

const updateSchema = z.object({
  kind: z.enum(["dream", "give"]),
  id: z.string().uuid(),
  description: z.string().trim().min(3).max(600),
  category: z.string().trim().max(60).optional().nullable(),
});

/**
 * Person-level dreams and gives written on dream.inc before any event has
 * adopted them (event_id null). Event-scoped entries are written by the
 * onboarding flow and edited through the event routes.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requirePerson();
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, message: auth.message },
      { status: auth.status },
    );
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Write at least a few words." },
      { status: 400 },
    );
  }
  if (await flaggedByModeration(parsed.data.entries.map((e) => e.description)))
    return NextResponse.json(
      { success: false, message: onboarding.flow.text_not_accepted },
      { status: 422 },
    );
  const admin = createAdminClient();
  const dreams = parsed.data.entries.filter((e) => e.kind === "dream");
  const gives = parsed.data.entries.filter((e) => e.kind === "give");
  const row = (e: z.infer<typeof entrySchema>) => ({
    person_id: auth.person.id,
    event_id: null,
    tenant_id: null,
    user_id: null,
    attendee_id: null,
    description: e.description,
    category: e.category || null,
    tags: e.tags,
  });
  if (dreams.length) {
    const { error } = await admin.from("dreams").insert(dreams.map(row));
    if (error)
      return NextResponse.json(
        { success: false, message: "Could not save your dreams." },
        { status: 500 },
      );
  }
  if (gives.length) {
    const { error } = await admin.from("gives").insert(gives.map(row));
    if (error)
      return NextResponse.json(
        { success: false, message: "Could not save your gives." },
        { status: 500 },
      );
  }
  await logActivity(auth.person.id, null, "entry_added");
  return NextResponse.json({ success: true });
}

/** Edit one of the person's own entries. Only that row changes. */
export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const auth = await requirePerson();
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, message: auth.message },
      { status: auth.status },
    );
  }
  const parsed = updateSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Write at least a few words." },
      { status: 400 },
    );
  }
  if (await flaggedByModeration([parsed.data.description]))
    return NextResponse.json(
      { success: false, message: onboarding.flow.text_not_accepted },
      { status: 422 },
    );
  const admin = createAdminClient();
  const table = parsed.data.kind === "dream" ? "dreams" : "gives";
  const { data, error } = await admin
    .from(table)
    .update({
      description: parsed.data.description,
      category: parsed.data.category || null,
    })
    .eq("id", parsed.data.id)
    .eq("person_id", auth.person.id)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    return NextResponse.json(
      { success: false, message: "Could not save that change." },
      { status: error ? 500 : 404 },
    );
  }
  return NextResponse.json({ success: true });
}

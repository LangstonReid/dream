import type { SupabaseClient } from "@supabase/supabase-js";

import { getOpenAI } from "@/lib/clients/openai";

import {
  AI_MATCH_CALIBRATION,
  buildMatchingText,
  hashMatchingText,
} from "./core";
import { recordUsage } from "./cost";

/**
 * Embed one attendee's dreams and gives the moment they finish onboarding.
 *
 * Runs in `after()` from the onboarding completion route so the attendee
 * never waits on it. By the time an organizer starts a matching run, the
 * embedding stage finds nothing stale and moves straight to retrieval. The
 * run's own embedding stage stays as the catch-up for anything this missed
 * (a failed call, an edited dream).
 */
export async function embedAttendeeSources(
  admin: SupabaseClient,
  eventId: string,
  attendeeId: string,
): Promise<void> {
  const [eventRes, dreamsRes, givesRes, profileRes] = await Promise.all([
    admin
      .from("events")
      .select("category, location, demographics_in_matching")
      .eq("id", eventId)
      .single<{
        category: string | null;
        location: string | null;
        demographics_in_matching: boolean;
      }>(),
    admin
      .from("dreams")
      .select("id, description, category, tags")
      .eq("event_id", eventId)
      .eq("attendee_id", attendeeId),
    admin
      .from("gives")
      .select("id, description, category, tags")
      .eq("event_id", eventId)
      .eq("attendee_id", attendeeId),
    admin
      .from("attendee_profiles")
      .select("occupation, one_liner")
      .eq("attendee_id", attendeeId)
      .maybeSingle<{ occupation: string | null; one_liner: string | null }>(),
  ]);
  if (eventRes.error || !eventRes.data) return;

  let location: string | null = null;
  if (eventRes.data.demographics_in_matching) {
    const demo = await admin
      .from("attendee_demographics")
      .select("location")
      .eq("attendee_id", attendeeId)
      .maybeSingle<{ location: string | null }>();
    location = demo.data?.location ?? null;
  }

  const sources = [
    ...(dreamsRes.data ?? []).map((d) => ({ kind: "dream" as const, row: d })),
    ...(givesRes.data ?? []).map((g) => ({ kind: "give" as const, row: g })),
  ].map(({ kind, row }) => {
    const text = buildMatchingText({
      kind,
      description: row.description,
      category: row.category,
      tags: row.tags,
      occupation: profileRes.data?.occupation,
      oneLiner: profileRes.data?.one_liner,
      location,
      eventCategory: eventRes.data.category,
      eventLocation: eventRes.data.location,
    });
    return { kind, id: row.id, text, textHash: hashMatchingText(text) };
  });
  if (sources.length === 0) return;

  const response = await getOpenAI().embeddings.create({
    model: AI_MATCH_CALIBRATION.embeddingModel,
    input: sources.map((s) => s.text),
  });
  await recordUsage(admin, {
    eventId,
    runId: null,
    purpose: "embedding",
    model: AI_MATCH_CALIBRATION.embeddingModel,
    usage: response.usage,
  });
  const vectors = response.data.toSorted((a, b) => a.index - b.index);

  const rows = sources.map((source, index) => ({
    event_id: eventId,
    source_kind: source.kind,
    dream_id: source.kind === "dream" ? source.id : null,
    give_id: source.kind === "give" ? source.id : null,
    attendee_id: attendeeId,
    text_hash: source.textHash,
    embedding: JSON.stringify(vectors[index]?.embedding ?? []),
  }));
  const dreamRows = rows.filter((r) => r.dream_id);
  const giveRows = rows.filter((r) => r.give_id);
  if (dreamRows.length) {
    await admin
      .from("matching_embeddings")
      .upsert(dreamRows, { onConflict: "dream_id" });
  }
  if (giveRows.length) {
    await admin
      .from("matching_embeddings")
      .upsert(giveRows, { onConflict: "give_id" });
  }
}

import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireOrganizer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const paramsSchema = z.object({ id: z.string().uuid() });
const COUNTED_STATUSES = ["sent", "delivered", "failed", "suppressed"] as const;

const querySchema = z.object({
  status: z.enum(COUNTED_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(200),
});

export interface EmailLogRow {
  id: string;
  emailType: string;
  status: string;
  toEmail: string | null;
  attempts: number | null;
  errorCode: string | null;
  error: string | null;
  sentAt: string;
}

/**
 * Every email sent for this event, one row per message, with the status, the
 * tries it took and the failure reason (FR-EML-4). `counts` is the total per
 * status over the whole event, so a load test can report "300 sent, 0 failed"
 * without paging through the rows.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const parsedParams = paramsSchema.safeParse(await params);
  const parsedQuery = querySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsedParams.success || !parsedQuery.success) {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid request." },
      { status: 400 },
    );
  }
  const eventId = parsedParams.data.id;
  const { status, limit } = parsedQuery.data;

  const auth = await requireOrganizer(eventId);
  if (!auth.ok) return auth.response;

  const admin = createAdminClient();

  let rowsQuery = admin
    .from("email_log")
    .select(
      "id, email_type, status, to_email, attempts, error_code, error, sent_at",
    )
    .eq("event_id", eventId)
    .order("sent_at", { ascending: false })
    .limit(limit);
  if (status) rowsQuery = rowsQuery.eq("status", status);

  // One exact count per status. Reading every row to count them here would stop
  // at the database's row limit and undercount a large event.
  const countFor = (statusFilter?: string) => {
    let q = admin
      .from("email_log")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId);
    if (statusFilter) q = q.eq("status", statusFilter);
    return q;
  };
  const [rowsRes, totalRes, ...statusRes] = await Promise.all([
    rowsQuery,
    countFor(),
    ...COUNTED_STATUSES.map((st) => countFor(st)),
  ]);
  if (rowsRes.error || totalRes.error || statusRes.some((r) => r.error)) {
    return NextResponse.json(
      { data: null, success: false, message: "Could not load the email log." },
      { status: 500 },
    );
  }

  const counts: Record<string, number> = {};
  COUNTED_STATUSES.forEach((st, i) => {
    const n = statusRes[i]?.count ?? 0;
    if (n > 0) counts[st] = n;
  });

  const rows: EmailLogRow[] = (rowsRes.data ?? []).map((r) => ({
    id: r.id,
    emailType: r.email_type,
    status: r.status,
    toEmail: r.to_email,
    attempts: r.attempts,
    errorCode: r.error_code,
    error: r.error,
    sentAt: r.sent_at,
  }));

  return NextResponse.json({
    data: { total: totalRes.count ?? 0, counts, rows },
    success: true,
  });
}

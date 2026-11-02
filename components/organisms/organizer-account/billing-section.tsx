"use client";

/**
 * Plan and billing for the organizer's organization. Read only: the flat
 * charge per event and what each event has paid. The only date shown is when
 * the event was created (SRS FR-EVT-3).
 */

import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";

import { organizerApi } from "@/lib/api/organizer";
import { organizerAccount as copy } from "@/lib/copy/organizer-account";

import { Card } from "./ui";

const LABEL =
  "text-[11px] font-bold uppercase tracking-[0.1em] text-text-faint";

const dollars = (cents: number): string =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);

export function BillingSection(): React.ReactElement {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["organizer", "billing"],
    queryFn: organizerApi.getBilling,
  });

  return (
    <Card title={copy.billing.title} description={copy.billing.description}>
      {isError && (
        <p className="text-[13px] text-danger-fg">{copy.billing.loadFailed}</p>
      )}
      {isLoading && <p className="text-[13px] text-muted-foreground">…</p>}
      {data && (
        <>
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className={LABEL}>{copy.billing.organization}</dt>
              <dd className="mt-1 text-[15px] font-semibold text-foreground">
                {data.organizationName ?? "-"}
              </dd>
            </div>
            <div>
              <dt className={LABEL}>{copy.billing.price}</dt>
              <dd className="mt-1 text-[15px] font-semibold text-foreground">
                {dollars(data.eventPriceCents)}
              </dd>
            </div>
            <div>
              <dt className={LABEL}>{copy.billing.events}</dt>
              <dd className="mt-1 text-[15px] font-semibold text-foreground">
                {data.events.length}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-[12px] text-text-faint">
            {copy.billing.flatCharge}
          </p>
          {data.events.length === 0 ? (
            <p className="mt-6 text-[13px] text-muted-foreground">
              {copy.billing.empty}
            </p>
          ) : (
            <ul className="mt-6 divide-y divide-border border-t border-border">
              {data.events.map((event) => (
                <li
                  key={event.id}
                  className="flex items-center justify-between gap-4 py-3 text-[14px]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-foreground">
                      {event.name}
                    </span>
                    <span className="text-[12px] text-muted-foreground">
                      {copy.billing.created}{" "}
                      {format(parseISO(event.createdAt), "MMM d, yyyy")}
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px] font-semibold text-foreground">
                    {copy.billing[event.payment]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

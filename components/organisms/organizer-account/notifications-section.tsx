"use client";

/**
 * Which emails the organizer gets. Each switch saves as soon as it is flipped,
 * and goes back if the save fails, so what is on screen is what is stored.
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { type NotificationPrefs, organizerApi } from "@/lib/api/organizer";
import { organizerAccount as copy } from "@/lib/copy/organizer-account";
import {
  NOTIFICATION_KEYS,
  type NotificationKey,
} from "@/lib/organizer/notification-prefs";

import { Card } from "./ui";

const QUERY_KEY = ["organizer", "notifications"] as const;

function Toggle({
  label,
  on,
  disabled,
  onChange,
}: {
  label: string;
  on: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
}): React.ReactElement {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-3 last:border-0">
      <span className="text-[14px] text-foreground">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!on)}
        className={[
          "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60",
          on ? "bg-primary" : "bg-surface-3",
        ].join(" ")}
      >
        <span
          className={[
            "absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none",
            on ? "translate-x-[22px]" : "translate-x-0.5",
          ].join(" ")}
        />
      </button>
    </div>
  );
}

export function NotificationsSection(): React.ReactElement {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: organizerApi.getNotifications,
  });
  const [saving, setSaving] = useState(false);

  async function change(key: NotificationKey, next: boolean): Promise<void> {
    if (!data) return;
    const previous = data;
    const updated: NotificationPrefs = { ...data, [key]: next };
    queryClient.setQueryData(QUERY_KEY, updated);
    setSaving(true);
    const result = await organizerApi.saveNotifications(updated);
    setSaving(false);
    if (result.success) {
      toast.success(copy.notifications.saved);
    } else {
      queryClient.setQueryData(QUERY_KEY, previous);
      toast.error(result.message ?? copy.notifications.saveFailed);
    }
  }

  return (
    <Card
      title={copy.notifications.title}
      description={copy.notifications.description}
    >
      {isError && (
        <p className="text-[13px] text-danger-fg">
          {copy.notifications.loadFailed}
        </p>
      )}
      {isLoading && <p className="text-[13px] text-muted-foreground">…</p>}
      {data && (
        <div>
          {NOTIFICATION_KEYS.map((key) => (
            <Toggle
              key={key}
              label={copy.notifications[key]}
              on={data[key]}
              disabled={saving}
              onChange={(next) => void change(key, next)}
            />
          ))}
        </div>
      )}
      <p className="mt-4 text-[12px] text-text-faint">
        {copy.notifications.note}
      </p>
    </Card>
  );
}

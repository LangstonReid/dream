"use client";

/**
 * Sign-in and security: change the password, and see or end the devices this
 * account is signed in on.
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow, parseISO } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/atoms/button";
import { organizerApi } from "@/lib/api/organizer";
import { organizerAccount as copy } from "@/lib/copy/organizer-account";

import { Card, Field, FormMessage } from "./ui";

const SESSIONS_QUERY_KEY = ["organizer", "sessions"] as const;

function PasswordCard(): React.ReactElement {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(): Promise<void> {
    setBusy(true);
    setError(null);
    const result = await organizerApi.changePassword(current, next);
    setBusy(false);
    if (!result.success) {
      setError(result.message ?? "Could not update your password.");
      return;
    }
    setCurrent("");
    setNext("");
    toast.success(copy.security.passwordUpdated);
  }

  return (
    <Card title={copy.security.passwordTitle}>
      <div className="grid max-w-md gap-4">
        <Field
          label={copy.security.currentPassword}
          type="password"
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
        />
        <Field
          label={copy.security.newPassword}
          type="password"
          value={next}
          onChange={setNext}
          autoComplete="new-password"
        />
      </div>
      <div className="mt-6">
        <Button
          variant="primary"
          size="sm"
          disabled={busy || !current || !next}
          onClick={() => void submit()}
        >
          {busy ? copy.security.updatingPassword : copy.security.updatePassword}
        </Button>
      </div>
      <FormMessage message={error} />
    </Card>
  );
}

function DevicesCard(): React.ReactElement {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: SESSIONS_QUERY_KEY,
    queryFn: organizerApi.getSessions,
  });
  const [busyId, setBusyId] = useState<string | null>(null);

  async function endOne(id: string): Promise<void> {
    setBusyId(id);
    const result = await organizerApi.endSession(id);
    setBusyId(null);
    if (result.success) {
      toast.success(copy.security.deviceSignedOut);
      await queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY });
    } else {
      toast.error(result.message ?? copy.security.devicesFailed);
    }
  }

  async function endAll(): Promise<void> {
    await organizerApi.signOutEverywhere();
    window.location.assign("/sign-in");
  }

  return (
    <Card
      title={copy.security.devicesTitle}
      description={copy.security.devicesDescription}
    >
      {isError && (
        <p className="text-[13px] text-danger-fg">
          {copy.security.devicesFailed}
        </p>
      )}
      {isLoading && <p className="text-[13px] text-muted-foreground">…</p>}
      <ul className="space-y-3 text-[14px]">
        {(data ?? []).map((session) => (
          <li
            key={session.id}
            className="flex items-center justify-between gap-4"
          >
            <span className="text-foreground">
              {session.device}
              {session.isCurrent && (
                <span className="ml-2 text-[12px] text-success-fg">
                  {copy.security.thisDevice}
                </span>
              )}
              <span className="mt-0.5 block text-[12px] text-muted-foreground">
                {copy.security.lastActive(
                  formatDistanceToNow(parseISO(session.lastActive), {
                    addSuffix: true,
                  }),
                )}
              </span>
            </span>
            {!session.isCurrent && (
              <Button
                variant="outline"
                size="sm"
                disabled={busyId === session.id}
                onClick={() => void endOne(session.id)}
              >
                {copy.security.signOutDevice}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[12px] text-text-faint">
        {copy.security.deviceNote}
      </p>
      <div className="mt-5">
        <Button variant="outline" size="sm" onClick={() => void endAll()}>
          {copy.security.signOutEverywhere}
        </Button>
      </div>
    </Card>
  );
}

export function SecuritySection(): React.ReactElement {
  return (
    <>
      <PasswordCard />
      <DevicesCard />
    </>
  );
}

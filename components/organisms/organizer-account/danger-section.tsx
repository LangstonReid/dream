"use client";

/**
 * Danger zone: sign out, and close the account. Closing an account signs the
 * organizer out everywhere and blocks their login. The events in their
 * organization stay, because the organization and its other organizers own
 * them.
 */

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/atoms/modal";
import { organizerApi } from "@/lib/api/organizer";
import { organizerAccount as copy } from "@/lib/copy/organizer-account";
import { useAuth } from "@/lib/hooks/use-auth";

import { Card } from "./ui";

export function DangerSection(): React.ReactElement {
  const { user, signOut } = useAuth();
  const email = user?.email ?? "";
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  function close(): void {
    setOpen(false);
    setTyped("");
  }

  async function remove(): Promise<void> {
    setBusy(true);
    const result = await organizerApi.deleteAccount();
    if (!result.success) {
      setBusy(false);
      toast.error(result.message ?? copy.danger.deleteFailed);
      return;
    }
    // The server has already signed this account out everywhere.
    window.location.assign("/sign-in");
  }

  return (
    <>
      <Card title={copy.danger.title} description={copy.danger.description}>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" size="sm" onClick={() => void signOut()}>
            {copy.danger.signOut}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpen(true)}
            className="border-danger-fg text-danger-fg hover:bg-danger-bg"
          >
            {copy.danger.deleteAccount}
          </Button>
        </div>
      </Card>

      <Modal isOpen={open} onClose={close} title={copy.danger.confirmTitle}>
        <div className="px-6 py-5">
          <p className="text-[14px] leading-relaxed text-foreground">
            {copy.danger.confirmBody}
          </p>
          <label className="mt-4 block">
            <span className="text-[12px] font-semibold text-muted-foreground">
              {copy.danger.confirmLabel(email)}
            </span>
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              className="mt-1 w-full rounded-sm border border-border bg-background px-3 py-2 text-[14px] text-foreground focus:border-danger-fg focus:outline-none"
            />
          </label>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={close}>
              {copy.danger.cancel}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={
                busy || typed.trim().toLowerCase() !== email.toLowerCase()
              }
              onClick={() => void remove()}
              className="bg-danger-fg hover:bg-danger-fg/90"
            >
              {copy.danger.deleteAccount}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

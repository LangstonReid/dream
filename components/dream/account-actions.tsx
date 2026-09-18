"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { home } from "@/lib/copy/home";

import { DreamButton } from "./primitives";

export function AccountActions(): React.ReactElement {
  const router = useRouter();
  const [busy, setBusy] = useState<"one" | "all" | null>(null);

  async function signOut(everywhere: boolean) {
    setBusy(everywhere ? "all" : "one");
    try {
      await fetch(`/api/account/signout${everywhere ? "?everywhere=1" : ""}`, {
        method: "POST",
      });
      router.push(everywhere ? "/sign-in?signed_out=everywhere" : "/sign-in");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-3">
      <DreamButton
        type="button"
        variant="ghost"
        loading={busy === "one"}
        onClick={() => signOut(false)}
        className="px-4 py-2 text-[14px]"
      >
        {home.account.signout}
      </DreamButton>
      <DreamButton
        type="button"
        variant="ghost"
        loading={busy === "all"}
        onClick={() => signOut(true)}
        className="px-4 py-2 text-[14px]"
      >
        {home.account.signout_everywhere}
      </DreamButton>
    </div>
  );
}

import type { OrganizationBilling } from "@/app/api/organizer/billing/route";
import type { OrganizerProfile } from "@/app/api/organizer/profile/route";
import type { OrganizerSession } from "@/app/api/organizer/sessions/route";

import type { NotificationPrefs } from "@/lib/organizer/notification-prefs";

export type {
  NotificationPrefs,
  OrganizationBilling,
  OrganizerProfile,
  OrganizerSession,
};

/** What the form sends. A field left out is left unchanged. */
export interface OrganizerProfileInput {
  name: string;
  hostName: string;
  bio: string;
  contactEmail: string;
  contactPhone: string;
  personalLink: string;
  photoUrl?: string | null;
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  message?: string;
}

async function call<T>(url: string, init?: RequestInit): Promise<Envelope<T>> {
  const res = await fetch(url, init);
  const json = (await res.json().catch(() => ({}))) as Envelope<T>;
  return { ...json, success: res.ok && json.success !== false };
}

async function load<T>(url: string): Promise<T> {
  const result = await call<T>(url);
  if (!result.success || result.data === undefined) {
    throw new Error(result.message ?? "Request failed");
  }
  return result.data;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export const organizerApi = {
  getProfile: () => load<OrganizerProfile>("/api/organizer/profile"),
  saveProfile: (input: OrganizerProfileInput) =>
    call<OrganizerProfile>("/api/organizer/profile", json("PATCH", input)),
  uploadPhoto: (file: File) => {
    const form = new FormData();
    form.set("file", file);
    return call<{ url: string }>("/api/organizer/photo", {
      method: "POST",
      body: form,
    });
  },
  changePassword: (currentPassword: string, newPassword: string) =>
    call<null>(
      "/api/organizer/password",
      json("POST", { currentPassword, newPassword }),
    ),
  getSessions: () => load<OrganizerSession[]>("/api/organizer/sessions"),
  endSession: (id: string) =>
    call<null>(`/api/organizer/sessions/${id}`, { method: "DELETE" }),
  signOutEverywhere: () =>
    call<null>("/api/account/signout?everywhere=1", { method: "POST" }),
  getNotifications: () =>
    load<NotificationPrefs>("/api/organizer/notifications"),
  saveNotifications: (prefs: NotificationPrefs) =>
    call<NotificationPrefs>("/api/organizer/notifications", json("PUT", prefs)),
  getBilling: () => load<OrganizationBilling>("/api/organizer/billing"),
  deleteAccount: () =>
    call<null>("/api/organizer/account", { method: "DELETE" }),
};

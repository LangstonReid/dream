"use client";

/**
 * The organizer's profile (SRS FR-PRO-1 and FR-PRO-2): photo, name, email,
 * organization, host name, short bio and contact details. Attendees of the
 * organizer's events see the same details on the event page.
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { organizerApi } from "@/lib/api/organizer";
import { organizerAccount as copy } from "@/lib/copy/organizer-account";
import { useAuth } from "@/lib/hooks/use-auth";
import { PROFILE_LIMITS } from "@/lib/organizer/profile-schema";

import { Card, Field, FormMessage, ReadOnlyField, TextAreaField } from "./ui";

export const PROFILE_QUERY_KEY = ["organizer", "profile"] as const;

export function ProfileSection(): React.ReactElement {
  const queryClient = useQueryClient();
  const { refresh } = useAuth();
  const { data, isLoading, isError } = useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: organizerApi.getProfile,
  });

  const [form, setForm] = useState({
    name: "",
    hostName: "",
    bio: "",
    contactEmail: "",
    contactPhone: "",
    personalLink: "",
  });
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoChanged, setPhotoChanged] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!data) return;
    setForm({
      name: data.name,
      hostName: data.hostName ?? "",
      bio: data.bio ?? "",
      contactEmail: data.contactEmail ?? "",
      contactPhone: data.contactPhone ?? "",
      personalLink: data.personalLink ?? "",
    });
    setPhotoUrl(data.photoUrl);
    setPhotoChanged(false);
  }, [data]);

  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function onPhoto(file: File | undefined): Promise<void> {
    if (!file) return;
    setError(null);
    setUploading(true);
    const result = await organizerApi.uploadPhoto(file);
    setUploading(false);
    if (!result.success || !result.data) {
      setError(result.message ?? copy.profile.photoFailed);
      return;
    }
    setPhotoUrl(result.data.url);
    setPhotoChanged(true);
  }

  async function save(): Promise<void> {
    if (!data) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    const result = await organizerApi.saveProfile({
      name: form.name,
      hostName: form.hostName,
      bio: form.bio,
      contactEmail: form.contactEmail,
      contactPhone: form.contactPhone,
      personalLink: form.personalLink,
      // Only send the photo when it was changed here: an older photo may not
      // be one this app stored, and it is left alone.
      ...(photoChanged ? { photoUrl: photoUrl ?? "" } : {}),
    });
    if (!result.success) {
      setSaving(false);
      setError(result.message ?? "Could not save your profile.");
      return;
    }

    setSaving(false);
    toast.success(copy.profile.saved);
    await queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY });
    await refresh();
  }

  if (isError) {
    return (
      <Card title={copy.profile.title}>
        <p className="text-[13px] text-danger-fg">{copy.loadFailed}</p>
      </Card>
    );
  }
  if (isLoading || !data) {
    return (
      <Card title={copy.profile.title}>
        <p className="text-[13px] text-muted-foreground">…</p>
      </Card>
    );
  }

  return (
    <Card title={copy.profile.title} description={copy.profile.description}>
      <div className="mb-6 flex items-center gap-4">
        <Avatar
          name={form.name}
          email={data.email}
          photoUrl={photoUrl}
          size="xl"
        />
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            void onPhoto(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <Button
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => fileInput.current?.click()}
        >
          {uploading ? copy.profile.uploading : copy.profile.changePhoto}
        </Button>
        {photoUrl && (
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              setPhotoUrl(null);
              setPhotoChanged(true);
            }}
          >
            {copy.profile.removePhoto}
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={copy.profile.fullName}
          value={form.name}
          onChange={set("name")}
          maxLength={PROFILE_LIMITS.name}
          autoComplete="name"
        />
        <ReadOnlyField
          label={copy.profile.email}
          value={data.email}
          note={copy.profile.emailNote}
        />
        <ReadOnlyField
          label={copy.profile.organization}
          value={data.organization?.name ?? ""}
          note={copy.profile.organizationNote}
        />
        <Field
          label={copy.profile.hostName}
          value={form.hostName}
          onChange={set("hostName")}
          note={copy.profile.hostNameNote}
          maxLength={PROFILE_LIMITS.hostName}
        />
        <div className="sm:col-span-2">
          <TextAreaField
            label={copy.profile.bio}
            value={form.bio}
            onChange={set("bio")}
            note={copy.profile.bioNote(form.bio.length, PROFILE_LIMITS.bio)}
            maxLength={PROFILE_LIMITS.bio}
          />
        </div>
        <Field
          label={copy.profile.contactEmail}
          type="email"
          value={form.contactEmail}
          onChange={set("contactEmail")}
          maxLength={PROFILE_LIMITS.contactEmail}
        />
        <Field
          label={copy.profile.contactPhone}
          type="tel"
          value={form.contactPhone}
          onChange={set("contactPhone")}
          maxLength={PROFILE_LIMITS.contactPhone}
          autoComplete="tel"
        />
        <Field
          label={copy.profile.website}
          type="url"
          value={form.personalLink}
          onChange={set("personalLink")}
          note={copy.profile.contactNote}
          maxLength={PROFILE_LIMITS.link}
        />
      </div>

      <div className="mt-6">
        <Button
          variant="primary"
          size="sm"
          disabled={saving || uploading}
          onClick={() => void save()}
        >
          {saving ? copy.profile.saving : copy.profile.save}
        </Button>
      </div>
      <FormMessage message={error} />
      <FormMessage message={notice} tone="info" />
    </Card>
  );
}

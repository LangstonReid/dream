"use client";

import { ExternalLink, Pencil, Phone, Quote } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button/button";
import { EditAttendeeProfileModal } from "@/components/organisms/edit-attendee-profile-modal/edit-attendee-profile-modal";
import { OCCUPATION_OPTIONS } from "@/lib/constants";

interface AttendeeProfileCardProps {
  eventId: string;
  token: string;
  fullName: string;
  email: string;
  occupation: string | null;
  personalLink: string | null;
  photoUrl: string | null;
  oneLiner: string | null;
  phone: string | null;
  accentColor: string;
}

function occupationLabel(value: string | null): string | null {
  if (!value) return null;
  const match = OCCUPATION_OPTIONS.find((o) => o.value === value);
  if (match) return match.label;
  // Fall back to a readable rendering of any legacy value already stored.
  return value
    .split("_")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

export function AttendeeProfileCard({
  eventId,
  token,
  fullName,
  email,
  occupation,
  personalLink,
  photoUrl,
  oneLiner,
  phone,
  accentColor,
}: AttendeeProfileCardProps): React.ReactElement {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);

  const handleSuccess = () => {
    setEditOpen(false);
    router.refresh();
  };

  const readableOccupation = occupationLabel(occupation);

  return (
    <>
      <div className="bg-white border border-border/60 rounded-2xl overflow-hidden">
        <div className="h-1 w-full" style={{ backgroundColor: accentColor }} />
        <div className="p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
              Your Profile
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
              className="flex items-center gap-1.5"
            >
              <Pencil size={12} />
              Profile
            </Button>
          </div>

          <div className="flex items-start gap-4">
            <div className="shrink-0">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={fullName}
                  className="w-16 h-16 rounded-2xl object-cover border border-border"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl overflow-hidden border border-border">
                  <Avatar email={email} size="lg" className="w-full h-full" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <h2 className="text-lg font-bold text-foreground leading-tight">
                  {fullName}
                </h2>
                {readableOccupation && (
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {readableOccupation}
                  </p>
                )}
              </div>
              {(personalLink || phone) && (
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {personalLink && (
                    <a
                      href={personalLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                    >
                      <ExternalLink size={11} className="shrink-0" />
                      {personalLink.replace(/^https?:\/\//, "")}
                    </a>
                  )}
                  {phone && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone size={11} className="shrink-0" />
                      {phone}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {oneLiner && (
            <div className="mt-4 pt-4 border-t border-border/60 flex items-start gap-2">
              <Quote
                size={14}
                className="text-muted-foreground/50 shrink-0 mt-0.5"
              />
              <p className="text-sm text-foreground italic leading-snug">
                {oneLiner}
              </p>
            </div>
          )}
        </div>
      </div>

      <EditAttendeeProfileModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSuccess={handleSuccess}
        eventId={eventId}
        token={token}
        initialFullName={fullName}
        initialOccupation={occupation ?? ""}
        initialPersonalLink={personalLink}
        initialPhotoUrl={photoUrl}
        initialOneLiner={oneLiner}
        initialPhone={phone}
      />
    </>
  );
}

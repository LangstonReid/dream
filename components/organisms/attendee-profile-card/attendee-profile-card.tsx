"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Pencil } from "lucide-react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button/button";
import { EditAttendeeProfileModal } from "@/components/organisms/edit-attendee-profile-modal/edit-attendee-profile-modal";

interface AttendeeProfileCardProps {
  eventId: string;
  token: string;
  fullName: string;
  email: string;
  occupation: string | null;
  personalLink: string | null;
  photoUrl: string | null;
  accentColor: string;
}

export function AttendeeProfileCard({
  eventId,
  token,
  fullName,
  email,
  occupation,
  personalLink,
  photoUrl,
  accentColor,
}: AttendeeProfileCardProps): React.ReactElement {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);

  const handleSuccess = () => {
    setEditOpen(false);
    // Re-render the server component so the new profile values appear in the card.
    router.refresh();
  };

  return (
    <>
      <div className='bg-white border border-border/60 rounded-2xl overflow-hidden'>
        {/* Accent top strip */}
        <div className='h-1 w-full' style={{ backgroundColor: accentColor }} />
        <div className='p-5'>
          <div className='flex items-center justify-between mb-4'>
            <p className='text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60'>
              Your Profile
            </p>
            <Button
              variant='outline'
              size='sm'
              onClick={() => setEditOpen(true)}
              className='flex items-center gap-1.5'
            >
              <Pencil size={12} />
              Profile
            </Button>
          </div>
          <div className='flex items-start gap-4'>
            <div className='shrink-0'>
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={fullName}
                  className='w-16 h-16 rounded-2xl object-cover border border-border'
                />
              ) : (
                <div className='w-16 h-16 rounded-2xl overflow-hidden border border-border'>
                  <Avatar email={email} size='lg' className='w-full h-full' />
                </div>
              )}
            </div>
            <div className='flex-1 min-w-0 space-y-2'>
              <div>
                <h2 className='text-lg font-bold text-foreground leading-tight'>
                  {fullName}
                </h2>
                {occupation && (
                  <p className='text-sm text-muted-foreground capitalize mt-0.5'>
                    {occupation.replace(/_/g, " ")}
                  </p>
                )}
              </div>
              {personalLink && (
                <div className='flex flex-wrap gap-x-4 gap-y-1.5'>
                  <a
                    href={personalLink}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='flex items-center gap-1.5 text-xs text-primary hover:underline'
                  >
                    <ExternalLink size={11} className='shrink-0' />
                    {personalLink.replace(/^https?:\/\//, "")}
                  </a>
                </div>
              )}
            </div>
          </div>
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
      />
    </>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { Button } from "@/components/atoms/button/button";
import { Modal } from "@/components/atoms/modal";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldSearchableSelect } from "@/components/molecules/form-field-searchable-select/form-field-searchable-select";
import { FormFieldTextarea } from "@/components/molecules/form-field-textarea/form-field-textarea";
import { OCCUPATION_OPTIONS } from "@/lib/constants";
import type { ApiResponse } from "@/types";
import type { AttendeeProfile } from "@/types/entities";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 MB
const ONE_LINER_MAX = 160;

const schema = z.object({
  fullName: z
    .string()
    .min(1, "Required.")
    .min(2, "Must be at least 2 characters."),
  occupation: z.string().min(1, "Please select your occupation."),
  personalLink: z
    .string()
    .optional()
    .refine(
      (v) => !v || v.startsWith("https://"),
      "Please enter a valid URL starting with https://",
    ),
  phone: z
    .string()
    .min(1, "Required.")
    .min(5, "Please enter a valid phone number.")
    .max(40, "Phone number seems too long."),
  oneLiner: z
    .string()
    .optional()
    .refine(
      (v) => !v || v.length <= ONE_LINER_MAX,
      `Keep it under ${ONE_LINER_MAX} characters.`,
    ),
});

type FormData = z.infer<typeof schema>;

interface EditAttendeeProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  eventId: string;
  token: string;
  initialFullName: string;
  initialOccupation: string;
  initialPersonalLink: string | null;
  initialPhotoUrl: string | null;
  initialOneLiner: string | null;
  initialPhone: string | null;
  attendeeEmail: string;
}

export function EditAttendeeProfileModal({
  isOpen,
  onClose,
  onSuccess,
  eventId,
  token,
  initialFullName,
  initialOccupation,
  initialPersonalLink,
  initialPhotoUrl,
  initialOneLiner,
  initialPhone,
  attendeeEmail,
}: EditAttendeeProfileModalProps): React.ReactElement {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(
    initialPhotoUrl,
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: initialFullName,
      occupation: initialOccupation,
      personalLink: initialPersonalLink ?? "",
      phone: initialPhone ?? "",
      oneLiner: initialOneLiner ?? "",
    },
  });

  const oneLinerValue = watch("oneLiner") ?? "";

  useEffect(() => {
    if (isOpen) {
      reset({
        fullName: initialFullName,
        occupation: initialOccupation,
        personalLink: initialPersonalLink ?? "",
        phone: initialPhone ?? "",
        oneLiner: initialOneLiner ?? "",
      });
      setPhotoFile(null);
      setPhotoPreview(initialPhotoUrl);
      setPhotoError(null);
      setServerError(null);
    }
  }, [
    isOpen,
    initialFullName,
    initialOccupation,
    initialPersonalLink,
    initialPhotoUrl,
    initialOneLiner,
    reset,
    initialPhone,
  ]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setPhotoError("Only JPG, PNG, and WEBP formats are supported.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      setPhotoError("Profile photo must be under 5 MB.");
      e.target.value = "";
      return;
    }

    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const removePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    setPhotoError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    setServerError(null);

    const body = new FormData();
    body.append("token", token);
    body.append("fullName", data.fullName);
    body.append("occupation", data.occupation);
    body.append("personalLink", data.personalLink ?? "");
    body.append("phone", data.phone);
    body.append("oneLiner", data.oneLiner ?? "");
    if (photoFile) body.append("photo", photoFile);

    try {
      const res = await fetch(`/api/event/${eventId}/attendee-profile`, {
        method: "PATCH",
        body,
      });
      const json = (await res.json()) as ApiResponse<AttendeeProfile>;
      if (!json.success) {
        setServerError(json.message ?? "Failed to update profile.");
        return;
      }
      toast.success(json.message ?? "Profile updated.");
      onSuccess();
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Profile"
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Photo */}
        <div className="flex flex-col items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            onChange={handleFileChange}
            className="hidden"
          />
          {photoPreview ? (
            <div className="relative w-28 h-28">
              <img
                src={photoPreview}
                alt="Preview"
                className="w-full h-full rounded-lg object-cover border border-border"
              />
              <button
                type="button"
                onClick={removePhoto}
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-sm bg-black/60 flex items-center justify-center text-white/80 hover:text-white transition-colors"
                aria-label="Remove photo"
              >
                <X size={12} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-28 h-28 flex flex-col items-center justify-center gap-2 border border-dashed border-border rounded-md text-muted-foreground hover:border-primary/40 hover:text-foreground transition-all"
            >
              <Upload size={18} />
              <span className="text-[11px]">Upload photo</span>
            </button>
          )}
          {photoError ? (
            <p className="text-xs text-destructive text-center">{photoError}</p>
          ) : (
            <p className="text-[11px] text-muted-foreground/60 text-center">
              JPG, PNG, WEBP · max 5 MB
            </p>
          )}
        </div>

        {/* Fields */}
        <FormField
          label="Full Name"
          placeholder="Jane Smith"
          error={errors.fullName?.message}
          {...register("fullName")}
        />

        <Controller
          name="occupation"
          control={control}
          render={({ field }) => (
            <FormFieldSearchableSelect
              label="Occupation"
              options={OCCUPATION_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder="Select your occupation"
              searchPlaceholder="Search occupations…"
              error={errors.occupation?.message}
            />
          )}
        />

        <FormField
          label="Personal Link"
          placeholder="https://linkedin.com/in/yourname"
          error={errors.personalLink?.message}
          {...register("personalLink")}
        />

        <FormField
          label="Phone"
          type="tel"
          placeholder="+1 415 555 0100"
          error={errors.phone?.message}
          {...register("phone")}
        />

        <div className="space-y-1.5">
          <label
            htmlFor="fld-edit-attendee-profile-modal-288"
            className="text-sm font-medium text-foreground"
          >
            Email
          </label>
          <input
            id="fld-edit-attendee-profile-modal-288"
            type="email"
            value={attendeeEmail}
            readOnly
            className="w-full px-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-muted-foreground cursor-not-allowed"
          />
        </div>

        <FormFieldTextarea
          label="One-liner"
          placeholder="A short personal statement or quote that sums you up."
          rows={2}
          maxLength={ONE_LINER_MAX}
          currentLength={oneLinerValue.length}
          error={errors.oneLiner?.message}
          {...register("oneLiner")}
        />

        {serverError && (
          <p className="text-xs text-destructive text-center">{serverError}</p>
        )}

        <p className="text-xs text-muted-foreground/60 text-center pt-2">
          Your information is private and never shared without your permission.
        </p>

        <div className="flex gap-3 pt-2">
          <Button
            variant="outline"
            type="button"
            className="flex-1"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            className="flex-1"
            disabled={submitting}
          >
            {submitting ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

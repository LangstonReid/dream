"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldSearchableSelect } from "@/components/molecules/form-field-searchable-select/form-field-searchable-select";
import { FormFieldTextarea } from "@/components/molecules/form-field-textarea/form-field-textarea";
import { OCCUPATION_OPTIONS } from "@/lib/constants";
import { StepIndicator } from "./step-indicator";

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
  oneLiner: z
    .string()
    .optional()
    .refine(
      (v) => !v || v.length <= ONE_LINER_MAX,
      `Keep it under ${ONE_LINER_MAX} characters.`,
    ),
  phone: z
    .string()
    .min(1, "Required.")
    .min(5, "Please enter a valid phone number.")
    .max(40, "Phone number seems too long. Please double-check."),
});

type FormData = z.infer<typeof schema>;

export interface ProfileData {
  fullName: string;
  occupation: string;
  personalLink: string;
  oneLiner: string;
  phone: string;
  photoFile: File | null;
  photoPreview: string | null;
}

interface StepProfileProps {
  attendeeEmail: string;
  initial: ProfileData;
  onNext: (data: ProfileData) => void;
}

export function StepProfile({
  attendeeEmail,
  initial,
  onNext,
}: StepProfileProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(initial.photoFile);
  const [photoPreview, setPhotoPreview] = useState<string | null>(
    initial.photoPreview,
  );
  const [photoError, setPhotoError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    control,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: initial.fullName,
      occupation: initial.occupation,
      personalLink: initial.personalLink,
      oneLiner: initial.oneLiner,
      phone: initial.phone,
    },
  });

  const fullName = watch("fullName");
  const occupation = watch("occupation");
  const phone = watch("phone");
  const oneLinerValue = watch("oneLiner") ?? "";
  const isNextEnabled = !!fullName?.trim() && !!occupation && !!phone?.trim();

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
      setPhotoError("Profile photo must be under 5MB.");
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

  const onSubmit = (data: FormData) => {
    onNext({
      fullName: data.fullName,
      occupation: data.occupation,
      personalLink: data.personalLink ?? "",
      oneLiner: data.oneLiner ?? "",
      phone: data.phone ?? "",
      photoFile,
      photoPreview,
    });
  };

  return (
    <div className="min-h-screen bg-background flex items-start justify-center py-12 px-6">
      <div className="max-w-3xl w-full">
        <StepIndicator currentStep={1} />

        <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-1">
          Personal Profile
        </h1>
        <p className="text-sm text-muted-foreground mb-8">
          Tell us a bit about yourself so others can connect with you.
        </p>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="bg-surface border border-border rounded-xl p-8">
            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8 items-start">
              {/* Left: photo upload */}
              <div className="flex flex-col items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {photoPreview ? (
                  <div className="w-full aspect-square max-w-[200px] relative">
                    <img
                      src={photoPreview}
                      alt="Preview"
                      className="w-full h-full rounded-lg object-cover border border-border"
                    />
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="absolute top-2 right-2 w-7 h-7 rounded-sm bg-black/60 flex items-center justify-center text-white/70 hover:text-white transition-colors"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full aspect-square max-w-[200px] flex flex-col items-center justify-center gap-3 border border-dashed border-border rounded-md text-muted-foreground hover:border-primary/40 hover:text-foreground transition-all"
                  >
                    <div className="w-12 h-12 rounded-xl bg-surface-2 flex items-center justify-center">
                      <Upload size={20} />
                    </div>
                    <span className="text-xs">Upload photo</span>
                  </button>
                )}
                {photoError ? (
                  <p className="text-xs text-destructive text-center">
                    {photoError}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground/60 text-center leading-relaxed">
                    Optional
                    <br />
                    JPG, PNG, WEBP · max 5 MB
                  </p>
                )}
              </div>

              {/* Right: form fields */}
              <div className="space-y-5">
                <FormField
                  label="Full Name"
                  placeholder="Jane Smith"
                  error={errors.fullName?.message}
                  {...register("fullName")}
                />

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-foreground">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={attendeeEmail}
                    readOnly
                    className="w-full px-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-muted-foreground cursor-not-allowed"
                  />
                </div>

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

                <div>
                  <FormField
                    label="Personal Link"
                    placeholder="https://linkedin.com/in/yourname"
                    error={errors.personalLink?.message}
                    {...register("personalLink")}
                  />
                  <p className="text-xs text-muted-foreground mt-1.5">
                    Optional — LinkedIn, website, or any public profile.
                  </p>
                </div>

                <div>
                  <FormField
                    label="Phone"
                    type="tel"
                    placeholder="+1 415 555 0100"
                    error={errors.phone?.message}
                    {...register("phone")}
                  />
                  <p className="text-xs text-muted-foreground mt-1.5">
                    Required — only revealed to people you match with.
                  </p>
                </div>

                <div>
                  <FormFieldTextarea
                    label="One-liner"
                    placeholder="A short personal statement or quote that sums you up."
                    rows={2}
                    maxLength={ONE_LINER_MAX}
                    currentLength={oneLinerValue.length}
                    error={errors.oneLiner?.message}
                    {...register("oneLiner")}
                  />
                  <p className="text-xs text-muted-foreground mt-1.5">
                    Optional — a quick line about who you are.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground/60 text-center mt-6 mb-3">
            Your information is private and never shared without your
            permission.
          </p>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            disabled={!isNextEnabled}
          >
            Next →
          </Button>
        </form>
      </div>
    </div>
  );
}

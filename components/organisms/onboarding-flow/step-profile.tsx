"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Upload, X } from "lucide-react";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldSelect } from "@/components/molecules/form-field-select/form-field-select";
import { OCCUPATION_OPTIONS } from "@/lib/constants";
import { StepIndicator } from "./step-indicator";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 MB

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
      "Please enter a valid URL starting with https://"
    ),
});

type FormData = z.infer<typeof schema>;

export interface ProfileData {
  fullName: string;
  occupation: string;
  personalLink: string;
  photoFile: File | null;
  photoPreview: string | null;
}

interface StepProfileProps {
  attendeeEmail: string;
  initial: ProfileData;
  onNext: (data: ProfileData) => void;
}

export function StepProfile({ attendeeEmail, initial, onNext }: StepProfileProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(initial.photoFile);
  const [photoPreview, setPhotoPreview] = useState<string | null>(initial.photoPreview);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: initial.fullName,
      occupation: initial.occupation,
      personalLink: initial.personalLink,
    },
  });

  const fullName = watch("fullName");
  const occupation = watch("occupation");
  const isNextEnabled = !!fullName?.trim() && !!occupation;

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
      photoFile,
      photoPreview,
    });
  };

  return (
    <div className="min-h-screen bg-background flex items-start justify-center py-12 px-6">
      <div className="max-w-3xl w-full">
        <StepIndicator currentStep={1} />

        <h1 className="text-2xl font-bold bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent mb-1">Personal Profile</h1>
        <p className="text-sm text-muted-foreground mb-8">
          Tell us a bit about yourself so others can connect with you.
        </p>

        <form onSubmit={handleSubmit(onSubmit)}>
          {/* Card */}
          <div className="bg-white border border-border rounded-2xl p-8">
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
                      className="w-full h-full rounded-2xl object-cover border border-border"
                    />
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/60 flex items-center justify-center text-white/70 hover:text-white transition-colors"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full aspect-square max-w-[200px] flex flex-col items-center justify-center gap-3 border border-dashed border-black/20 rounded-2xl text-muted-foreground hover:border-primary/40 hover:text-foreground transition-all"
                  >
                    <div className="w-12 h-12 rounded-xl bg-black/5 flex items-center justify-center">
                      <Upload size={20} />
                    </div>
                    <span className="text-xs">Upload photo</span>
                  </button>
                )}
                {photoError ? (
                  <p className="text-xs text-destructive text-center">{photoError}</p>
                ) : (
                  <p className="text-xs text-muted-foreground/60 text-center leading-relaxed">
                    Optional<br />JPG, PNG, WEBP · max 5 MB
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
                  <label className="text-sm font-medium text-foreground">Email Address</label>
                  <input
                    type="email"
                    value={attendeeEmail}
                    readOnly
                    className="w-full px-4 py-2.5 text-sm bg-black/5 border border-black/10 rounded-lg text-muted-foreground cursor-not-allowed"
                  />
                </div>

                <FormFieldSelect
                  label="Occupation"
                  options={OCCUPATION_OPTIONS}
                  error={errors.occupation?.message}
                  {...register("occupation")}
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
              </div>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full mt-6"
            disabled={!isNextEnabled}
          >
            Next →
          </Button>
        </form>
      </div>
    </div>
  );
}

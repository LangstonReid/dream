"use client";

import { Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import type {
  PriorDream,
  PriorGive,
} from "@/app/api/onboarding/[eventId]/prior-profile/route";
import { Button } from "@/components/atoms/button/button";
import { SearchableSelect } from "@/components/atoms/searchable-select/searchable-select";
import { DREAM_GIVE_CATEGORIES, OCCUPATION_OPTIONS } from "@/lib/constants";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const ONE_LINER_MAX = 160;

export interface ReviewSubmitPayload {
  profile: {
    fullName: string;
    occupation: string;
    personalLink: string;
    oneLiner: string;
    phone: string;
    photoFile: File | null;
    existingPhotoUrl: string | null;
  };
  dreams: PriorDream[];
  gives: PriorGive[];
}

interface ReturningUserReviewProps {
  attendeeEmail: string;
  eventName: string;
  priorEventName: string | null;
  initialProfile: {
    fullName: string;
    occupation: string;
    personalLink: string;
    photoUrl: string | null;
    oneLiner: string | null;
    phone: string | null;
  };
  initialDreams: PriorDream[];
  initialGives: PriorGive[];
  onSubmit: (payload: ReviewSubmitPayload) => void;
  onStartOver: () => void;
  isSubmitting: boolean;
  submitError: string | null;
}

type DraftItem = PriorDream;

export function ReturningUserReview({
  attendeeEmail,
  eventName,
  priorEventName,
  initialProfile,
  initialDreams,
  initialGives,
  onSubmit,
  onStartOver,
  isSubmitting,
  submitError,
}: ReturningUserReviewProps) {
  // Profile state
  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [occupation, setOccupation] = useState(initialProfile.occupation);
  const [personalLink, setPersonalLink] = useState(initialProfile.personalLink);
  const [oneLiner, setOneLiner] = useState(initialProfile.oneLiner ?? "");
  const [phone, setPhone] = useState(initialProfile.phone ?? "");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(
    initialProfile.photoUrl,
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dreams, setDreams] = useState<DraftItem[]>(initialDreams);
  const [gives, setGives] = useState<DraftItem[]>(initialGives);

  // Validation + submit gating
  const [formError, setFormError] = useState<string | null>(null);

  const displayedPhoto = photoPreview ?? existingPhotoUrl;

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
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
    setExistingPhotoUrl(null);
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    setPhotoFile(null);
    setPhotoPreview(null);
    setExistingPhotoUrl(null);
    setPhotoError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleSubmit() {
    setFormError(null);
    if (!fullName.trim()) {
      setFormError("Full name is required.");
      return;
    }
    if (!occupation) {
      setFormError("Occupation is required.");
      return;
    }
    if (personalLink && !personalLink.startsWith("https://")) {
      setFormError("Personal link must start with https://");
      return;
    }
    if (!phone.trim()) {
      setFormError("Phone number is required.");
      return;
    }
    const validDreams = dreams.filter(
      (d) => d.description.trim() && d.category,
    );
    const validGives = gives.filter((g) => g.description.trim() && g.category);

    onSubmit({
      profile: {
        fullName: fullName.trim(),
        occupation,
        personalLink: personalLink.trim(),
        oneLiner: oneLiner.trim().slice(0, ONE_LINER_MAX),
        phone: phone.trim().slice(0, 40),
        photoFile,
        existingPhotoUrl,
      },
      dreams: validDreams,
      gives: validGives,
    });
  }

  return (
    <div className="min-h-screen bg-background flex items-start justify-center py-12 px-6">
      <div className="max-w-3xl w-full space-y-6">
        {/* Header */}
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-2">
            Welcome back
          </p>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-2">
            Is this still accurate?
          </h1>
          <p className="text-sm text-muted-foreground max-w-xl mx-auto">
            We pulled your profile, Dreams, and Gives
            {priorEventName
              ? ` from ${priorEventName}`
              : " from your last event"}
            . Update anything that&apos;s changed — maybe you&apos;ve raised,
            found your cofounder, or have something new to offer — then join{" "}
            <span className="font-medium text-foreground">{eventName}</span>.
          </p>
        </div>

        {/* Profile card */}
        <section className="bg-white border border-border rounded-2xl p-6 sm:p-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-5">
            Your profile
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-[160px_1fr] gap-6 items-start">
            <div className="flex flex-col items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handlePhotoChange}
                className="hidden"
              />
              {displayedPhoto ? (
                <div className="w-full aspect-square max-w-[160px] relative">
                  <img
                    src={displayedPhoto}
                    alt="Profile"
                    className="w-full h-full rounded-2xl object-cover border border-border"
                  />
                  <button
                    type="button"
                    onClick={removePhoto}
                    className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/60 flex items-center justify-center text-white/70 hover:text-white transition-colors"
                    aria-label="Remove photo"
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full aspect-square max-w-[160px] flex flex-col items-center justify-center gap-3 border border-dashed border-black/20 rounded-2xl text-muted-foreground hover:border-primary/40 hover:text-foreground transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-black/5 flex items-center justify-center">
                    <Upload size={18} />
                  </div>
                  <span className="text-xs">Upload photo</span>
                </button>
              )}
              {photoError && (
                <p className="text-xs text-destructive text-center">
                  {photoError}
                </p>
              )}
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Smith"
                  className="w-full px-4 py-2.5 text-sm bg-white border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  Email
                </label>
                <input
                  type="email"
                  value={attendeeEmail}
                  readOnly
                  className="w-full px-4 py-2.5 text-sm bg-black/5 border border-black/10 rounded-lg text-muted-foreground cursor-not-allowed"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  Occupation
                </label>
                <SearchableSelect
                  options={OCCUPATION_OPTIONS}
                  value={occupation}
                  onChange={setOccupation}
                  placeholder="Select your occupation"
                  searchPlaceholder="Search occupations…"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  Personal Link
                </label>
                <input
                  type="url"
                  value={personalLink}
                  onChange={(e) => setPersonalLink(e.target.value)}
                  placeholder="https://linkedin.com/in/yourname"
                  className="w-full px-4 py-2.5 text-sm bg-white border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Optional — LinkedIn, website, or any public profile.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  Phone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 415 555 0100"
                  maxLength={40}
                  readOnly={!!initialProfile.phone}
                  className={[
                    "w-full px-4 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30",
                    initialProfile.phone
                      ? "bg-black/5 border-black/10 text-muted-foreground cursor-not-allowed"
                      : "bg-white border-border",
                  ].join(" ")}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {initialProfile.phone
                    ? "Locked once set, just like your email."
                    : "Required — only revealed to people you match with."}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  One-liner
                </label>
                <textarea
                  value={oneLiner}
                  onChange={(e) => setOneLiner(e.target.value)}
                  placeholder="A short personal statement or quote that sums you up."
                  rows={2}
                  maxLength={ONE_LINER_MAX}
                  className="w-full px-4 py-2.5 text-sm bg-white border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                />
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    Optional — a quick line about who you are.
                  </p>
                  <span
                    className={[
                      "text-[11px]",
                      oneLiner.length > ONE_LINER_MAX
                        ? "text-destructive"
                        : "text-muted-foreground",
                    ].join(" ")}
                  >
                    {oneLiner.length}/{ONE_LINER_MAX}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Dreams */}
        <ItemListSection
          title="Your Dreams"
          subtitle="What you&rsquo;re looking for. Edit or remove anything that&rsquo;s changed."
          items={dreams}
          onChange={setDreams}
          emptyAddLabel="Add a Dream"
        />

        {/* Gives */}
        <ItemListSection
          title="Your Gives"
          subtitle="What you can offer others. Update anything you no longer have bandwidth for."
          items={gives}
          onChange={setGives}
          emptyAddLabel="Add a Give"
        />

        {/* Submit */}
        {(formError || submitError) && (
          <p className="text-sm text-destructive text-center">
            {formError ?? submitError}
          </p>
        )}

        <div className="flex flex-col sm:flex-row-reverse gap-3">
          <Button
            type="button"
            variant="primary"
            size="lg"
            className="w-full sm:flex-1"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Joining…" : `Confirm and join ${eventName}`}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full sm:w-auto"
            onClick={onStartOver}
            disabled={isSubmitting}
          >
            Start from scratch
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Reusable section for Dreams / Gives ─────────────────────────────────────

interface ItemListSectionProps {
  title: string;
  subtitle: string;
  items: DraftItem[];
  onChange: (next: DraftItem[]) => void;
  emptyAddLabel: string;
}

function ItemListSection({
  title,
  subtitle,
  items,
  onChange,
  emptyAddLabel,
}: ItemListSectionProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [draftDesc, setDraftDesc] = useState("");
  const [draftCategory, setDraftCategory] = useState("");

  function startEdit(i: number) {
    setIsAdding(false);
    setEditingIndex(i);
    setDraftDesc(items[i].description);
    setDraftCategory(items[i].category);
  }

  function startAdd() {
    setEditingIndex(null);
    setIsAdding(true);
    setDraftDesc("");
    setDraftCategory("");
  }

  function cancelDraft() {
    setEditingIndex(null);
    setIsAdding(false);
    setDraftDesc("");
    setDraftCategory("");
  }

  function saveDraft() {
    if (!draftDesc.trim() || !draftCategory) return;
    if (editingIndex !== null) {
      const next = items.slice();
      next[editingIndex] = {
        description: draftDesc.trim(),
        category: draftCategory,
        tags: items[editingIndex].tags,
      };
      onChange(next);
    } else if (isAdding) {
      onChange([
        ...items,
        { description: draftDesc.trim(), category: draftCategory, tags: [] },
      ]);
    }
    cancelDraft();
  }

  function remove(i: number) {
    onChange(items.filter((_, idx) => idx !== i));
    if (editingIndex === i) cancelDraft();
  }

  const draftActive = editingIndex !== null || isAdding;
  const canAddMore = items.length < 3;

  return (
    <section className="bg-white border border-border rounded-2xl p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {title}
          </h2>
          <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
        </div>
      </div>

      <div className="space-y-2">
        {items.map((item, i) => {
          const isEditing = editingIndex === i;
          if (isEditing) {
            return (
              <DraftRow
                key={`edit-${i}`}
                desc={draftDesc}
                category={draftCategory}
                onDescChange={setDraftDesc}
                onCategoryChange={setDraftCategory}
                onCancel={cancelDraft}
                onSave={saveDraft}
              />
            );
          }
          return (
            <div
              key={`${item.description}-${i}`}
              className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl border border-border bg-black/[0.02]"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground">{item.description}</p>
                {item.category && (
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-1">
                    {item.category}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(i)}
                  className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Edit"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                  aria-label="Remove"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}

        {isAdding && (
          <DraftRow
            desc={draftDesc}
            category={draftCategory}
            onDescChange={setDraftDesc}
            onCategoryChange={setDraftCategory}
            onCancel={cancelDraft}
            onSave={saveDraft}
          />
        )}
      </div>

      {!draftActive && canAddMore && (
        <button
          type="button"
          onClick={startAdd}
          className="mt-3 flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
        >
          <Plus size={14} />
          {items.length === 0 ? emptyAddLabel : "Add another"}
        </button>
      )}
    </section>
  );
}

interface DraftRowProps {
  desc: string;
  category: string;
  onDescChange: (v: string) => void;
  onCategoryChange: (v: string) => void;
  onCancel: () => void;
  onSave: () => void;
}

function DraftRow({
  desc,
  category,
  onDescChange,
  onCategoryChange,
  onCancel,
  onSave,
}: DraftRowProps) {
  const canSave = !!desc.trim() && !!category;
  return (
    <div className="px-4 py-3 rounded-xl border border-primary/30 bg-primary/[0.03] space-y-2">
      <textarea
        value={desc}
        onChange={(e) => onDescChange(e.target.value)}
        placeholder="Describe it in a sentence…"
        rows={2}
        className="w-full px-3 py-2 text-sm bg-white border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
      />
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="flex-1 px-3 py-2 text-sm bg-white border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Category…</option>
          {DREAM_GIVE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={onSave}
            disabled={!canSave}
          >
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

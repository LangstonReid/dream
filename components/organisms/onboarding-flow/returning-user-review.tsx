"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type {
  PriorDream,
  PriorGive,
} from "@/app/api/onboarding/[eventId]/prior-profile/route";
import { Button } from "@/components/atoms/button/button";
import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";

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

function formatTimeAgo(isoDate: string): string {
  const now = new Date();
  const then = new Date(isoDate);
  const diffMs = now.getTime() - then.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 1) return "Added today";
  if (diffDays === 1) return "Added yesterday";
  if (diffDays < 30) return `Added ${diffDays} days ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 1) return "Added 1 month ago";
  if (diffMonths < 12) return `Added ${diffMonths} months ago`;

  const diffYears = Math.floor(diffMonths / 12);
  return diffYears === 1 ? "Added 1 year ago" : `Added ${diffYears} years ago`;
}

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
  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [phone, setPhone] = useState(initialProfile.phone ?? "");
  const [dreams, setDreams] = useState<DraftItem[]>(initialDreams);
  const [gives, setGives] = useState<DraftItem[]>(initialGives);
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit() {
    setFormError(null);
    if (!fullName.trim()) {
      setFormError("Full name is required.");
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
        // Pass through existing profile fields unchanged so they aren't nulled out
        occupation: initialProfile.occupation,
        personalLink: initialProfile.personalLink,
        oneLiner: initialProfile.oneLiner ?? "",
        phone: phone.trim().slice(0, 40),
        photoFile: null,
        existingPhotoUrl: initialProfile.photoUrl,
      },
      dreams: validDreams,
      gives: validGives,
    });
  }

  return (
    <div className="min-h-screen bg-background flex items-start justify-center py-12 px-6">
      <div className="max-w-2xl w-full space-y-6">
        {/* Header */}
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-2">
            Welcome back
          </p>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-2">
            Still accurate?
          </h1>
          <p className="text-sm text-muted-foreground max-w-xl mx-auto">
            We pulled your profile, Dreams, and Gives
            {priorEventName
              ? ` from ${priorEventName}`
              : " from your last event"}
            . Update anything that&apos;s changed, then join{" "}
            <span className="font-medium text-foreground">{eventName}</span>.
          </p>
        </div>

        {/* Profile card, simplified to name + contact only */}
        <section className="bg-surface border border-border rounded-xl p-6 sm:p-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-5">
            Your profile
          </h2>
          <div className="space-y-4 max-w-sm">
            <div className="space-y-1.5">
              <label
                htmlFor="fld-returning-user-review-143"
                className="text-sm font-medium text-foreground"
              >
                Full Name
              </label>
              <input
                id="fld-returning-user-review-143"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Smith"
                className="w-full px-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fld-returning-user-review-156"
                className="text-sm font-medium text-foreground"
              >
                Email
              </label>
              <input
                id="fld-returning-user-review-156"
                type="email"
                value={attendeeEmail}
                readOnly
                className="w-full px-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-muted-foreground cursor-not-allowed"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fld-returning-user-review-168"
                className="text-sm font-medium text-foreground"
              >
                Phone
              </label>
              <input
                id="fld-returning-user-review-168"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 415 555 0100"
                maxLength={40}
                readOnly={!!initialProfile.phone}
                className={[
                  "w-full px-4 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30",
                  initialProfile.phone
                    ? "bg-surface-2 border-border text-muted-foreground cursor-not-allowed"
                    : "bg-surface border-border",
                ].join(" ")}
              />
              <p className="text-xs text-muted-foreground">
                {initialProfile.phone
                  ? "Locked once set, just like your email."
                  : "Required, only revealed to people you match with."}
              </p>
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
            Start fresh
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
        createdAt: items[editingIndex].createdAt,
      };
      onChange(next);
    } else if (isAdding) {
      onChange([
        ...items,
        {
          description: draftDesc.trim(),
          category: draftCategory,
          tags: [],
          createdAt: new Date().toISOString(),
        },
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
    <section className="bg-surface border border-border rounded-xl p-6 sm:p-8">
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
              className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl border border-border bg-surface-2"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground">{item.description}</p>
                {item.category && (
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-0.5">
                    {item.category}
                  </p>
                )}
                {item.createdAt && (
                  <p className="text-[10px] text-muted-foreground/50 mt-0.5">
                    {formatTimeAgo(item.createdAt)}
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
        className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
      />
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="flex-1 px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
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

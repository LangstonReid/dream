/** copy-ok
 * Event setup editor strings (the organizer's customization modal).
 * Sentence case, no em dashes, tokens in braces filled by `fill()`.
 */
export const eventSetup = {
  dialog_label: "Event setup",
  close_label: "Close event setup",
  close: "Close",
  rail_title: "Event setup",
  unsaved_marker: "Unsaved changes",
  preview_badge: "Preview",
  preview_badge_tooltip:
    "Changes here are not applied to the event yet. Saving is not available.",
  sections: {
    details: {
      title: "Event details",
      description:
        "The facts of the event. These appear in the header, the welcome page, and the footer.",
    },
    look: {
      title: "Look",
      description:
        "Colors, logo, and type. Everything the attendee sees inherits these.",
    },
    words: {
      title: "Words",
      description:
        "The sentences your attendees read. Defaults are written to work for any event; change only what should sound like you.",
    },
    questions: {
      title: "Questions",
      description:
        "What you ask and how long it takes. Fewer questions means more people finish.",
    },
    categories: {
      title: "Categories",
      description:
        "The menu your attendees pick from when they write a dream or a give.",
    },
    matching: {
      title: "Matching",
      description:
        "How the matcher behaves for this room. Attendees feel these choices, they do not see them.",
    },
  },
  demographics: {
    label: "Demographics",
    soon: "Soon",
    tooltip:
      "Which demographic questions to ask, how they are worded, and who can see the answers. Not built yet.",
  },
  logo: {
    too_large: "That file is over 1MB. Choose a smaller PNG, SVG or JPG.",
    unreadable: "That file could not be read. Try another one.",
  },
  token_fields: {
    footer_left: "Footer left",
    completion_headline: "Completion headline",
    completion_body: "Completion body",
  },
  token_error:
    "Unknown token in {field}. Use one of the chips beneath the field.",
  confirm: {
    unsaved_one: "You have {n} unsaved change.",
    unsaved_many: "You have {n} unsaved changes.",
    reset_prompt: "Reset every field in {section} to its default?",
    keep_editing: "Keep editing",
    discard_close: "Discard and close",
    reset_section: "Reset section",
    save_close: "Save and close",
  },
  footer: {
    unsaved_one: "{n} unsaved change",
    unsaved_many: "{n} unsaved changes",
    none: "No unsaved changes",
    reset_tooltip: "Puts every field in {section} back to the shipped default.",
    discard_tooltip: "Throws away every unsaved change in all six sections.",
    reset_section: "Reset section",
    discard: "Discard",
    saved: "Saved",
    save: "Save changes",
    preview_note:
      "Preview only. Saving to the event is not available yet. Your edits stay on this device until it is.",
    save_unavailable: "Saving is not available yet.",
    applies:
      "Applies to attendees who open your invite after you save. Anyone already mid-onboarding finishes on the version they started.",
  },
} as const;

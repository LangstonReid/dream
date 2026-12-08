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
  /** The Suggested Gives editor on the Questions tab (SRS FR-CAT-5). */
  suggested_gives: {
    label: "Suggested gives",
    helper:
      "Up to three example offers, in your voice. Attendees see them above their first Give, tap one to start with it, and can change every word.",
    row_label: "Suggestion {n}",
    placeholder: "I can review your pitch deck before you present it.",
    category_label: "Category",
    remove: "Remove",
    add: "Add a suggestion",
    limit: "That is the most we can show.",
    preview_host: "Ideas from {host}",
    preview_host_fallback: "Ideas from your host",
  },
  preview_badge: "Preview",
  preview_badge_tooltip:
    "Every section is saved to the event. Categories, Questions and Matching will take effect as the new onboarding and matching go live.",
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
        "The menu your attendees pick from when they write a dream or a give. Dreams and Gives each have their own list.",
    },
    matching: {
      title: "Matching",
      description:
        "How the matcher behaves for this room. Attendees feel these choices, they do not see them.",
    },
  },
  categories: {
    side_label: "Choose which list to edit",
    dreams: "Dreams",
    gives: "Gives",
    copy_from_dreams: "Copy from Dreams",
    copy_from_dreams_helper:
      "Replaces the Give list with the Dream list, using the Give wording.",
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
    wrong_type: "Choose a PNG, SVG or JPG file.",
    unsafe_svg:
      "That SVG contains scripts or outside links. Export a plain one.",
    upload_failed: "The logo could not be uploaded. Try again.",
  },
  details: {
    capacity_below_attendees:
      "Capacity cannot be lower than the {n} attendees already in this event.",
    capacity_decrease:
      "Capacity cannot be lowered. It is {n} now. Raise it or clear it.",
    portal_url_helper:
      "Made when you created the event. Anyone with this link can join while the event is open.",
    copy_link: "Copy join link",
    link_copied: "Copied",
  },
  save: {
    failed: "Your changes were not saved. Try again.",
    not_loaded:
      "We could not load what you saved before, so saving now could overwrite it. Reload the page and try again.",
    contrast_adjusted:
      "Saved. Your primary color was too light to read, so we darkened it.",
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
    saving: "Saving",
    applies:
      "Look and Words apply to attendees who open your invite after you save. Details are saved to the event. Categories, Questions and Matching are saved too and will take effect as the new onboarding and matching go live.",
  },
} as const;

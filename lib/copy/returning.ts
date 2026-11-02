/**
 * The two screens a guest sees when their invite is for an address that
 * already has a Dream account: sign in, then choose what to bring.
 * Sentence case, no em dashes.
 */
export const returning = {
  back: {
    title: "Welcome back, {first_name}.",
    body: "You have dreams and gives on Dream already. Sign in to bring them to {event}.",
    link: "Email me a link",
    not_you: "Not {first_name}? Join with a different email.",
    not_you_warning:
      "This creates a separate account. Your other dreams and gives stay with {email}.",
    join_cta: "Continue",
    sent_title: "Check your inbox.",
    sent_body:
      "We sent a link to {email}. Open it on this device and you will come straight back here.",
    sent_resend: "Send it again",
    sent_failed: "We could not send that. Try again in a minute.",
  },
  bring: {
    title: "Bring these to {event}?",
    body: "Everything is checked. Untick anything that doesn't fit this room.",
    add: "Add one for this event",
    dreams: "Your dreams",
    gives: "Your gives",
    finish: "Finish",
    step: "Step {n} of {total}",
    ready: "Ready for {event}.",
    summary_dreams_one: "1 dream",
    summary_dreams_many: "{n} dreams",
    summary_gives_one: "1 give",
    summary_gives_many: "{n} gives",
    summary:
      "{dreams} and {gives} will come with you. Your name and contact details carry over from your Dream account.",
    continue: "Continue",
    back: "Back",
    add_cta: "Add",
    cancel: "Cancel",
    dream_placeholder: "What you're after at this event",
    give_placeholder: "What you can offer here",
    load_failed: "We could not load your saved dreams and gives. Try again.",
    need_one_each: "Bring or add at least one dream and one give to finish.",
  },
} as const;

/**
 * Attendee onboarding strings that depend on how many Dreams and Gives the
 * organizer asked for. Sentence case, no em dashes. Tokens in braces are
 * filled by `fill()`.
 */

export const onboarding = {
  entries: {
    dream_title_lead: "What do you ",
    dream_title_emphasis: "most",
    dream_title_tail: " want?",
    give_title: "What can you offer?",
    /** The first screen of a side, which has to carry everything a first-timer needs. */
    dream_first:
      "Share a big, real dream you've got for this year. Start by tapping the category of your dream and we'll help you shape it into one clear sentence. Or, feel free to just say it in your own words.",
    give_first:
      "Share something real you can do for someone else this year. Start by tapping the category of your 'give' and we'll help you shape it into one clear sentence. Or, feel free to just say it in your own words.",
    dream_count_many: "You'll share {total} dreams, this'll be your first.",
    give_count_many: "You'll share {total} gives, this'll be your first.",
    dream_count_one: "You'll share one dream.",
    give_count_one: "You'll share one give.",
    dream_middle:
      "Dream {n}. What other BIG goals are you after this year? Could be career or personal focused.",
    dream_last: "Dream #{n}. Last one, make it count!",
    give_middle_lead: "Your give number {n}. What other ",
    give_middle_emphasis: "valuable",
    give_middle_tail:
      " opportunity, physical thing, or experience can you offer someone else? Could be career focused or something fun.",
    give_last: "Give #{n}. Last one, what can you offer others?",
  },
  identity: {
    first_name_required: "Enter your first name.",
    last_name_required: "Enter your last name.",
    email_required: "Enter your email.",
    email_invalid: "That email does not look right.",
    check_fields: "Check the highlighted fields above.",
  },
  flow: {
    invitation: "Invitation",
    continue: "Continue",
    finish: "Finish and join",
    finish_early: "Finish with what I have.",
    generic_error: "Something went wrong. Try again.",
    pick_category: "Pick what kind of {noun} this is.",
    example_same: "Make it yours: change at least the parts about you.",
    own_words: "Put one part in your own words so this sounds like you.",
    already_joined:
      "You have already joined this event. Use the link in your email to open your dashboard, or ask your host to send a new one.",
    invited_use_link:
      "This email was invited to the event. Use the link in your invitation email to continue.",
    join_failed: "Could not start onboarding. Please try again.",
    text_not_accepted:
      "We could not use that wording. Please change it and try again.",
    not_loaded_title: "That step did not load.",
    not_loaded_body:
      "Nothing you have entered is lost. Go back a step and try again.",
    try_again: "Try again",
  },
} as const;

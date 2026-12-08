/**
 * Why a password was refused when the auth provider, not our own checks,
 * turns it down. Each one says what to do next.
 */
export const passwordRefused = {
  leaked: "That password has shown up in a data leak. Pick a different one.",
  short: "Too short. Ten characters or more.",
  characters: "Mix letters, numbers and a symbol, or use a longer phrase.",
  weak: "That one is too easy to guess. Try a longer, less common one.",
  same: "That's your current password. Pick a new one.",
  signInAgain: "For your security, sign in again, then change your password.",
  generic: "We couldn't save that password. Try again in a moment.",
} as const;

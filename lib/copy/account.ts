/** copy-ok
 * Account strings. Source: dream-attendee-account-brief.md, Section 7.
 * Sentence case, no em dashes, tokens in braces filled by `fill()`.
 */
export const account = {
  signin: {
    title: "Sign in.",
    lede: "Use the email you joined with.",
    email_label: "Email",
    continue: "Continue",
    password_label: "Password",
    signin: "Sign in",
    forgot: "Forgot password?",
    use_link: "Email me a link instead",
    new_here: "New here?",
    create: "Create an account.",
    wrong_password: "That password doesn't match. Try again or use a link.",
    rate_limited: "Too many tries. Wait a minute or use a link.",
    edit_email: "Edit",
    start_pilot: "Start a pilot",
    eyebrow_organizer: "Organizer",
    eyebrow_attendee: "Attendee",
    wrong_door: "Picked the wrong door? Your email sorts it out.",
  },
  google: {
    continue: "Continue with Google",
    or: "or",
    start_failed: "Could not reach Google. Try again or use your email.",
    errors: {
      google_failed:
        "Google sign-in did not finish. Try again, or use your email.",
      google_organizer_email:
        "That email belongs to an organizer account. Sign in with your password.",
      google_unverified:
        "Google could not confirm that email address. Use your email instead.",
    },
  },
  theme: {
    label: "Theme",
    light: "Light",
    dark: "Dark",
    device: "Device",
  },
  check: {
    title: "Check your inbox.",
    body: "We sent a sign-in link to {email}. It works for 15 minutes.",
    first_title: "Let's set your password.",
    first_body:
      "You haven't set a password yet. We sent a link to {email}. Open it to create one and get into your Home. It works for 15 minutes.",
    open_gmail: "Open Gmail",
    open_outlook: "Open Outlook",
    resend_in: "Didn't get it? Resend in {time}",
    resend: "Resend link",
    resend_exhausted: "Check your spam folder or try a different email.",
    wrong_email: "Wrong address?",
    use_different: "Use a different email.",
    other_device: "Signed in on your other device. You can close this tab.",
    public_join:
      "One more step: open the link we just sent to {email} to keep what you wrote.",
  },
  expired: {
    title: "That link has expired.",
    body: "Links work once and for 15 minutes. Enter your email and we'll send a fresh one.",
    cta: "Send a new link",
  },
  password: {
    title: "One password, and you're set.",
    title_reset: "Choose a new password.",
    lede: "You'll use it to sign in to Dream from now on. Your email link still works whenever you'd rather use that.",
    lede_reset: "Anyone signed in with the old one will be signed out.",
    label: "Password",
    show: "Show",
    hide: "Hide",
    make: "Make one for me",
    save: "Save and continue",
    meter: {
      empty: "Type a password",
      short: "Too short. Ten characters or more.",
      common: "Too common. Try something only you would think of.",
      email: "That's your email. Pick something else.",
      ok: "Getting there.",
      good: "That will hold.",
      strong: "Strong.",
      generated: "Strong. Write it down or save it to your browser.",
    },
  },
  forgot: {
    title: "Forgot your password?",
    lede: "Enter your email and we'll send a link to choose a new one.",
    cta: "Send a link",
  },
  join: {
    title: "Create your account.",
    lede: "Write what you're after and what you can offer. When a community you're part of runs on Dream, you'll already be ready.",
    first_name: "First name",
    cta: "Continue",
    have_account: "Already have an account?",
    signin: "Sign in.",
  },
  choose: {
    title: "Where to?",
    organizer: "Your events as an organizer",
    organizer_meta: "{n} events",
    home: "Your Home as an attendee",
    home_meta: "{n} events · {m} matches",
    remember: "Remember my choice on this device",
  },
} as const;

/** Replace `{token}` placeholders. */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(values[key] ?? `{${key}}`),
  );
}

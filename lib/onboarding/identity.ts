/**
 * Checks the "who is joining" step against what the event asks for.
 *
 * Name and email are always required. Phone and the personal link are
 * required, optional or hidden, as the organizer set them: a hidden field is
 * never checked, an optional one is checked only when something was typed, and
 * a required one must be present and valid. Pure, so the rule is the same on
 * the screen and in the tests.
 */

import type { CountryCode } from "libphonenumber-js";

import { onboarding } from "@/lib/copy/onboarding";
import type { FieldMode } from "@/lib/organizer/setup-defaults";
import { validatePersonalLink } from "./link";
import { validateRegionalPhoneNumber } from "./phone";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface IdentityInput {
  firstName: string;
  lastName: string;
  email: string;
  phoneInput: string;
  phoneCountry: CountryCode;
  personalLink: string;
}

export type IdentityErrors = Record<string, string>;

export function validateIdentity(
  identity: IdentityInput,
  modes: { phone: FieldMode; personalLink: FieldMode },
): IdentityErrors {
  const copy = onboarding.identity;
  const errors: IdentityErrors = {};

  if (!identity.firstName.trim()) errors.firstName = copy.first_name_required;
  if (!identity.lastName.trim()) errors.lastName = copy.last_name_required;
  if (!identity.email.trim()) errors.email = copy.email_required;
  else if (!EMAIL.test(identity.email.trim()))
    errors.email = copy.email_invalid;

  if (modes.phone !== "hidden") {
    const typed = identity.phoneInput.trim() !== "";
    if (modes.phone === "required" || typed) {
      const phone = validateRegionalPhoneNumber(
        identity.phoneInput,
        identity.phoneCountry,
      );
      if (phone.error) errors.phone = phone.error;
    }
  }

  if (modes.personalLink !== "hidden") {
    const typed = identity.personalLink.trim() !== "";
    if (modes.personalLink === "required" || typed) {
      const link = validatePersonalLink(identity.personalLink);
      if (link.error) errors.personalLink = link.error;
    }
  }

  return errors;
}

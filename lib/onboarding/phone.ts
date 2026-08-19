import {
  AsYouType,
  type CountryCode,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from "libphonenumber-js";

export interface PhoneValue {
  country: CountryCode;
  national: string;
  e164: string;
  formattedInternational: string;
}

export interface PhoneValidationResult {
  value: PhoneValue | null;
  error: string | null;
}

export function formatPhoneInput(
  rawValue: string,
  country: CountryCode,
): string {
  return new AsYouType(country).input(rawValue);
}

export function validateRegionalPhoneNumber(
  rawValue: string,
  country: CountryCode,
): PhoneValidationResult {
  const national = rawValue.trim();

  if (!national) {
    return {
      value: null,
      error: "Enter your phone number to continue.",
    };
  }

  const phoneNumber = parsePhoneNumberFromString(national, country);

  if (!phoneNumber?.isValid()) {
    return {
      value: null,
      error: `Enter a valid phone number for +${getCountryCallingCode(country)}.`,
    };
  }

  return {
    value: {
      country,
      national,
      e164: phoneNumber.number,
      formattedInternational: phoneNumber.formatInternational(),
    },
    error: null,
  };
}

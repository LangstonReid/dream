/**
 * Escapes a value for use as a whole `like` or `ilike` pattern.
 *
 * In those patterns `_` stands for any one character and `%` for any run of
 * them, and both are legal in an email address, so `john_doe@x.com` would also
 * match `johnXdoe@x.com`. Escaping them makes the match exact while keeping
 * `ilike`'s case-insensitivity.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

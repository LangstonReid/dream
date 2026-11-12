import { createHash } from "node:crypto";

/**
 * The per-person ID sent to OpenAI as `safety_identifier`. It lets OpenAI tie
 * misuse to one end user instead of the whole organization. It is a hash, so
 * neither an email nor a database id leaves the server.
 */
export function safetyIdentifier(id: string): string {
  return createHash("sha256").update(`dream:${id}`).digest("hex").slice(0, 32);
}

import OpenAI from "openai";

import { guardedFetch } from "@/lib/clients/openai-fetch";
import { openaiEnv } from "@/lib/constants/env";

let client: OpenAI | undefined;

/**
 * The one OpenAI client for the whole app.
 *
 * Lazy so that importing this module never throws at boot when the key is
 * absent (a Stripe webhook must not depend on an OpenAI key). Bounded so a
 * hung request cannot pin a serverless function for its full duration. Every
 * request goes through `guardedFetch`: the kill switch and the call log.
 */
export function getOpenAI(): OpenAI {
  if (!client) {
    client = new OpenAI({
      apiKey: openaiEnv().OPENAI_API_KEY,
      timeout: 20_000,
      maxRetries: 1,
      fetch: guardedFetch,
    });
  }
  return client;
}

/**
 * Compatibility export. Resolves the client on first property access so
 * existing `openai.chat.completions.create(...)` call sites keep working.
 */
export const openai: OpenAI = new Proxy({} as OpenAI, {
  get(_target, prop, receiver) {
    const real = getOpenAI();
    const value = Reflect.get(real, prop, receiver);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

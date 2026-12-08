/**
 * The fetch the OpenAI client uses. Every request to OpenAI passes through
 * here, so two things that must hold for all of them live in one place:
 *
 * - a kill switch: with OPENAI_DISABLED=true nothing leaves the server;
 * - one log line per call (endpoint, model, status, tokens, time), so spend and
 *   traffic can be traced even for routes that write no usage row.
 *
 * The log never contains the prompt, the reply or the key.
 */

/** Thrown instead of calling OpenAI while the kill switch is on. */
export class OpenAIDisabledError extends Error {
  constructor() {
    super("OpenAI calls are switched off (OPENAI_DISABLED).");
    this.name = "OpenAIDisabledError";
  }
}

interface CallLog {
  path: string;
  model: string | null;
  status: number;
  ms: number;
  inputTokens?: number;
  /** Part of `inputTokens` that came from OpenAI's prompt cache. */
  cachedTokens?: number;
  outputTokens?: number;
  errorCode?: string | null;
  blocked?: boolean;
}

function logCall(entry: CallLog): void {
  console.info(JSON.stringify({ log: "openai_call", ...entry }));
}

function modelOf(body: unknown): string | null {
  if (typeof body !== "string") return null;
  try {
    const model = (JSON.parse(body) as { model?: unknown }).model;
    return typeof model === "string" ? model : null;
  } catch {
    return null;
  }
}

/**
 * Tokens and error code from a reply. Embedding replies carry whole vectors
 * and the matcher already records their usage, so only chat replies and
 * failures are read.
 */
async function readReply(
  res: Response,
  path: string,
): Promise<
  Pick<CallLog, "inputTokens" | "cachedTokens" | "outputTokens" | "errorCode">
> {
  if (res.ok && !path.endsWith("/chat/completions")) return {};
  try {
    const json = (await res.clone().json()) as {
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        prompt_tokens_details?: { cached_tokens?: number } | null;
      };
      error?: { code?: string | null; type?: string | null };
    };
    return {
      inputTokens: json.usage?.prompt_tokens,
      cachedTokens: json.usage?.prompt_tokens_details?.cached_tokens,
      outputTokens: json.usage?.completion_tokens,
      errorCode: json.error ? (json.error.code ?? json.error.type) : undefined,
    };
  } catch {
    return {};
  }
}

export async function guardedFetch(
  input: string | URL | Request,
  init?: RequestInit,
): Promise<Response> {
  const url =
    typeof input === "string" ? input : "url" in input ? input.url : input.href;
  const path = new URL(url).pathname;
  const model = modelOf(init?.body);

  if (process.env.OPENAI_DISABLED === "true") {
    logCall({ path, model, status: 0, ms: 0, blocked: true });
    throw new OpenAIDisabledError();
  }

  const started = Date.now();
  try {
    const res = await fetch(input, init);
    logCall({
      path,
      model,
      status: res.status,
      ms: Date.now() - started,
      ...(await readReply(res, path)),
    });
    return res;
  } catch (err) {
    logCall({ path, model, status: 0, ms: Date.now() - started });
    throw err;
  }
}

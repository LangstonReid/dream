/**
 * Connection errors that happen before a request is sent. Nothing reached the
 * server, so sending the request again can never apply it twice.
 */
const NOT_SENT = new Set([
  "UND_ERR_CONNECT_TIMEOUT",
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
]);

const MAX_ATTEMPTS = 3;

function errorCode(error: unknown): string | undefined {
  const cause = (error as { cause?: { code?: unknown } } | null)?.cause;
  return typeof cause?.code === "string" ? cause.code : undefined;
}

/**
 * fetch that tries again when the connection could not be opened. A matching
 * run makes thousands of requests, and one that never connected should not end
 * a step. Any other failure, including one after the request was sent, is
 * thrown as before.
 */
export async function fetchRetryingConnect(
  input: Parameters<typeof fetch>[0],
  init?: Parameters<typeof fetch>[1],
): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(input, init);
    } catch (error) {
      const code = errorCode(error);
      if (attempt >= MAX_ATTEMPTS || !code || !NOT_SENT.has(code)) throw error;
      // Many workers fail together, so spread the next tries out a little.
      await new Promise((resolve) =>
        setTimeout(resolve, 200 * attempt + Math.random() * 200),
      );
    }
  }
}

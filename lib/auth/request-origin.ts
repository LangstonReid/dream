import type { NextRequest } from "next/server";

import { APP_URL } from "@/lib/email/_brand";

/**
 * The public address of the app, for building redirects.
 *
 * Behind a reverse proxy, `request.url` can carry the server's own listening
 * address (`localhost:3000`) instead of the public host, which sends people to
 * localhost after sign-in. `NEXT_PUBLIC_APP_URL` is the address the app is
 * served from, so use it when set and fall back to the request URL otherwise.
 */
export function requestOrigin(request: NextRequest): string {
  return APP_URL ? APP_URL.replace(/\/+$/, "") : request.nextUrl.origin;
}

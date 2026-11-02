import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { isSupabaseAuthCookie } from "@/lib/supabase/auth-cookies";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    // Fail loudly at boot. An empty key silently signs every user out.
    throw new Error(`${name} must be set`);
  }
  return value;
}

const supabaseUrl = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
  requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

// Routes that require an authenticated session
const PROTECTED_ROUTES = ["/dashboard", "/onboarding", "/profile", "/admin"];
// Routes only accessible when NOT authenticated
const AUTH_ROUTES = ["/login", "/register"];

// Paths where we need to check the user's role
const ROLE_CHECK_PATHS = ["/admin", "/dashboard", "/login", "/register"];

function signInUrl(request: NextRequest, next: string | null): URL {
  const url = new URL("/sign-in", request.url);
  if (next?.startsWith("/") && !next.startsWith("//")) {
    url.searchParams.set("next", next);
  }
  return url;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const isProtectedRoute = PROTECTED_ROUTES.some((route) =>
    pathname.startsWith(route),
  );
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));
  const needsRoleCheck = ROLE_CHECK_PATHS.some((p) => pathname.startsWith(p));
  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => isSupabaseAuthCookie(cookie.name));

  if (!hasAuthCookie) {
    if (isProtectedRoute) {
      return NextResponse.redirect(signInUrl(request, pathname));
    }
    // One sign-in for everyone. The old organizer login page forwards.
    if (pathname === "/login") {
      const next = request.nextUrl.searchParams.get("redirectTo");
      return NextResponse.redirect(signInUrl(request, next));
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  // Refresh the session, IMPORTANT: do not add any logic between createServerClient
  // and supabase.auth.getUser(). A stale session could allow access to protected routes.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect unauthenticated users away from protected pages
  if (!user && isProtectedRoute) {
    return NextResponse.redirect(signInUrl(request, pathname));
  }
  if (!user && pathname === "/login") {
    return NextResponse.redirect(signInUrl(request, null));
  }

  // For paths that need role awareness, fetch the user's role once
  if (user && needsRoleCheck) {
    const { data: profile } = await supabase
      .from("users_profiles")
      .select("user_role, is_deleted")
      .eq("id", user.id)
      .single<{ user_role: string; is_deleted: boolean | null }>();

    // A closed account has no access, even with a session that is still live.
    if (profile?.is_deleted) {
      return NextResponse.redirect(signInUrl(request, null));
    }

    const isSuperAdmin = profile?.user_role === "super_admin";

    // No organizer profile means an attendee account. Their place is Home.
    if (
      !profile &&
      (pathname.startsWith("/dashboard") || pathname.startsWith("/admin"))
    ) {
      return NextResponse.redirect(new URL("/home", request.url));
    }
    if (!profile && isAuthRoute) {
      return NextResponse.redirect(new URL("/home", request.url));
    }

    // Super admin hitting /dashboard → send to /admin
    if (isSuperAdmin && pathname.startsWith("/dashboard")) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    // Non-super-admin hitting /admin → send to /dashboard
    if (!isSuperAdmin && pathname.startsWith("/admin")) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    // Authenticated users hitting auth pages
    if (isAuthRoute) {
      return NextResponse.redirect(
        new URL(isSuperAdmin ? "/admin" : "/dashboard", request.url),
      );
    }
  }

  return supabaseResponse;
}

// In some setups this is expected to be exported as `middleware`
export { proxy as middleware };

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico, public assets
     * - auth/callback (must be publicly accessible)
     */
    "/((?!_next/static|_next/image|favicon.ico|auth/callback|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

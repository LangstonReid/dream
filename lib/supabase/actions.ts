"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { sendPasswordResetEmail } from "@/lib/email/send-password-reset";
import { dashboardPathForRole, USER_ROLES } from "@/lib/home-route";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export interface AuthResult {
  error?: string;
  successUrl?: string;
}

/**
 * Register a new user with email + password.
 * Supabase sends a confirmation email; user must click it before signing in.
 */
export async function registerWithPassword(
  fullName: string,
  email: string,
  password: string,
): Promise<AuthResult> {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${APP_URL}/auth/callback`,
      data: { full_name: fullName },
    },
  });

  if (error) {
    if (
      error.message.toLowerCase().includes("already registered") ||
      error.message.toLowerCase().includes("already exists")
    ) {
      return {
        error:
          "An account with this email already exists. Please sign in instead.",
      };
    }
    return { error: error.message };
  }

  // Sign out so the user must log in manually, this ensures the profile
  // (created by the DB trigger) is fully available before the first session.
  await supabase.auth.signOut();

  return { successUrl: "/sign-in?registered=true" };
}

/**
 * Sign in an existing user with email + password.
 * Evaluates user role and returns appropriate dashboard path or access denied.
 */
export async function signInWithPassword(
  email: string,
  password: string,
): Promise<AuthResult> {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const { data: authData, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      error:
        "Invalid email or password. Please check your details and try again.",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("users_profiles")
    .select("user_role, is_deleted")
    .eq("id", authData.user.id)
    .maybeSingle<{ user_role: string; is_deleted: boolean | null }>();

  if (profileError) {
    await supabase.auth.signOut();
    return {
      error:
        "We couldn't verify your account permissions. Please try again in a moment.",
    };
  }

  if (profile?.is_deleted) {
    await supabase.auth.signOut();
    return { error: "This account has been deactivated." };
  }

  const role = profile?.user_role ?? USER_ROLES.USER;
  const successUrl = dashboardPathForRole(role);

  if (!successUrl) {
    await supabase.auth.signOut();
    return {
      error: "Access denied. This login is for Organizers and Admins only.",
    };
  }

  return { successUrl };
}

/**
 * Send a magic link OTP to the user's email.
 * After clicking the link, they land on /auth/callback.
 */
export async function signInWithMagicLink(email: string): Promise<AuthResult> {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${APP_URL}/auth/callback`,
      shouldCreateUser: false,
    },
  });

  if (error) {
    return { error: error.message };
  }

  return {};
}

/**
 * Sign out the current user and redirect to /login.
 */
export async function signOut(): Promise<void> {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);
  await supabase.auth.signOut();
  redirect("/");
}

/**
 * Send a password reset email using the Email 06 template through Resend.
 * Generates a Supabase recovery action link and embeds it in our own email so
 * the V1 Email Suite styling is consistent. User clicks the link →
 * /auth/callback → /reset-password.
 *
 * Always returns success to the caller, never reveals whether an account
 * exists for the given email.
 */
export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const admin = createAdminClient();

  const { data: linkData, error } = await admin.auth.admin.generateLink({
    type: "recovery",
    email,
    options: {
      redirectTo: `${APP_URL}/auth/callback?next=/reset-password`,
    },
  });

  if (error || !linkData?.properties?.hashed_token) {
    return {};
  }

  // Link directly to our reset-password page with the hashed token as a query
  // param. The page verifies the token client-side via supabase.auth.verifyOtp().
  // This avoids Gmail/email scanners pre-fetching Supabase's one-time verify
  // endpoint and consuming the token before the user clicks.
  const resetUrl = `${APP_URL}/reset-password?token_hash=${linkData.properties.hashed_token}&type=recovery`;

  const { data: profile } = await admin
    .from("users_profiles")
    .select("name")
    .eq("email", email)
    .maybeSingle<{ name: string | null }>();

  const firstName = profile?.name?.split(/\s+/)[0] ?? "there";

  await sendPasswordResetEmail({
    to: email,
    firstName,
    resetUrl,
  });

  return {};
}

/**
 * Update the password for the currently authenticated user.
 * Must be called while the user has a valid reset session from the email link.
 */
export async function updatePassword(password: string): Promise<AuthResult> {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return { error: error.message };
  }

  return {};
}

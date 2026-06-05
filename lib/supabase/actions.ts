"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { sendPasswordResetEmail } from "@/lib/email/send-password-reset";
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

  // Sign out so the user must log in manually — this ensures the profile
  // (created by the DB trigger) is fully available before the first session.
  await supabase.auth.signOut();

  return { successUrl: "/login?registered=true" };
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

  const { data: profile } = await supabase
    .from("users_profiles")
    .select("user_role, is_deleted")
    .eq("id", authData.user.id)
    .single();

  if (profile?.is_deleted) {
    await supabase.auth.signOut();
    return { error: "This account has been deactivated." };
  }

  // If no profile exists yet, allow through as organizer (profile created on first login)
  const role = profile?.user_role ?? "organizer";

  if (role === "attendee") {
    await supabase.auth.signOut();
    return {
      error: "Access denied. This login is for Organizers and Admins only.",
    };
  }

  const successUrl = role === "super_admin" ? "/admin" : "/dashboard";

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
      shouldCreateUser: true,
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
  redirect("/login");
}

/**
 * Send a password reset email using the Email 06 template via nodemailer.
 * Generates a Supabase recovery action link and embeds it in our own email so
 * the V1 Email Suite styling is consistent. User clicks the link →
 * /auth/callback → /reset-password.
 *
 * Always returns success to the caller — never reveals whether an account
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

  if (error || !linkData?.properties?.action_link) {
    return {};
  }

  // Replace the redirect target in the action link so Supabase sends the user
  // straight to /reset-password (skipping /auth/callback). The AuthProvider's
  // onAuthStateChange picks up the #access_token fragment automatically and
  // establishes the session client-side.
  const resetUrl = linkData.properties.action_link.replace(
    /redirect_to=[^&]*/,
    `redirect_to=${encodeURIComponent(`${APP_URL}/reset-password`)}`,
  );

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

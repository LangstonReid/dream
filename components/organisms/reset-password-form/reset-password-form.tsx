"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";

const schema = z
  .object({
    password: z
      .string()
      .min(8, { message: "Password must be at least 8 characters" }),
    confirmPassword: z
      .string()
      .min(1, { message: "Please confirm your password" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof schema>;

function getAccessTokenFromHash(): string | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash.substring(1);
  const params = new URLSearchParams(hash);
  return params.get("access_token");
}

export function ResetPasswordForm(): React.ReactElement {
  const [serverError, setServerError] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const token = getAccessTokenFromHash();
    setAccessToken(token);
    // Clean the hash from the URL to avoid leaking the token in browser history
    if (token) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (data: FormValues) => {
    setServerError(null);

    if (!accessToken) {
      setServerError("Reset link is invalid or expired. Please request a new one.");
      return;
    }

    // Call Supabase REST API directly with the recovery access token
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/user`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!,
        },
        body: JSON.stringify({ password: data.password }),
      },
    );

    if (!res.ok) {
      const err = await res.json().catch(() => null);
      setServerError(err?.msg ?? "Failed to update password. Please try again.");
      return;
    }

    router.replace("/login?password_updated=true");
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col w-full">
      <FormField
        label="New password"
        type="password"
        placeholder="••••••••"
        id="new-password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register("password")}
      />

      <FormField
        label="Confirm password"
        type="password"
        placeholder="••••••••"
        id="confirm-password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />

      {serverError && (
        <p className="text-sm text-destructive mb-4 -mt-2 animate-[fadeIn_0.2s_ease]">
          {serverError}
        </p>
      )}

      {!accessToken && !serverError && (
        <p className="text-sm text-destructive mb-4 -mt-2">
          No reset token found. Please use the link from your email.
        </p>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={isSubmitting || !accessToken}
        className="w-full mt-2"
      >
        {isSubmitting ? "Updating…" : "Update Password"}
      </Button>
    </form>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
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

export function ResetPasswordForm(): React.ReactElement {
  const [serverError, setServerError] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(true);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    async function verifyToken() {
      // Try token_hash from query params (new approach, Gmail-safe)
      const tokenHash = searchParams.get("token_hash");
      const type = searchParams.get("type");

      if (tokenHash && type === "recovery") {
        // Verify via Supabase REST API (POST, not GET, won't be pre-fetched)
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/verify`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!,
            },
            body: JSON.stringify({ token_hash: tokenHash, type: "recovery" }),
          },
        );

        if (res.ok) {
          const data = await res.json();
          if (data.access_token) {
            setAccessToken(data.access_token);
            window.history.replaceState(null, "", window.location.pathname);
          } else {
            setServerError(
              "Reset link is invalid or expired. Please request a new one.",
            );
          }
        } else {
          setServerError(
            "Reset link is invalid or expired. Please request a new one.",
          );
        }
        setVerifying(false);
        return;
      }

      // Fallback: try #access_token from hash (legacy approach)
      const hash = window.location.hash.substring(1);
      const params = new URLSearchParams(hash);
      const token = params.get("access_token");

      if (token) {
        setAccessToken(token);
        window.history.replaceState(null, "", window.location.pathname);
      }

      setVerifying(false);
    }

    verifyToken();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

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
      setServerError(
        "Reset link is invalid or expired. Please request a new one.",
      );
      return;
    }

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
      setServerError(
        err?.msg ?? "Failed to update password. Please try again.",
      );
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

      {verifying && (
        <p className="text-sm text-muted-foreground mb-4 -mt-2">
          Verifying your reset link…
        </p>
      )}

      {!accessToken && !verifying && !serverError && (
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

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { signInWithPassword } from "@/lib/supabase/actions";

const loginSchema = z.object({
  email: z
    .string()
    .min(1, { message: "Required." })
    .email({ message: "Please enter a valid email address." }),
  password: z.string().min(1, { message: "Required." }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function PasswordLoginForm(): React.ReactElement {
  const [showPassword, setShowPassword] = useState(false);
  const [credentialError, setCredentialError] = useState<string | null>(null);
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get("password_updated") === "true") {
      toast.success(
        "Password updated successfully. Please sign in with your new password.",
        { id: "password-updated" },
      );
      // Clean the URL so the toast doesn't fire again on re-renders
      window.history.replaceState(null, "", "/login");
    }
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onSubmit",
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setCredentialError(null);
    const result = await signInWithPassword(data.email, data.password);
    if (result?.error) {
      setCredentialError(result.error);
    } else if (result?.successUrl) {
      toast.success("Welcome back! Redirecting you to your dashboard.");
      window.location.href = result.successUrl;
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col w-full">
      <FormField
        label="Email Address"
        type="email"
        placeholder="you@example.com"
        id="login-email"
        autoComplete="email"
        spellCheck={false}
        error={errors.email?.message}
        {...register("email")}
      />

      <div className="relative">
        <FormField
          label="Password"
          type={showPassword ? "text" : "password"}
          placeholder="••••••••"
          id="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <button
          type="button"
          onClick={() => setShowPassword((v) => !v)}
          className="absolute right-3 top-[38px] text-muted-foreground hover:text-foreground transition-colors"
          tabIndex={-1}
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>

      <div className="flex justify-end -mt-3 mb-4">
        <Link
          href="/forgot-password"
          className="text-sm text-foreground no-underline transition-colors duration-200 hover:text-primary font-medium"
        >
          Forgot password?
        </Link>
      </div>

      {credentialError && (
        <p className="text-sm text-destructive mb-4 animate-[fadeIn_0.2s_ease]">
          {credentialError}
        </p>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={isSubmitting}
        className="w-full"
      >
        {isSubmitting ? "Signing in…" : "Sign In"}
      </Button>
    </form>
  );
}

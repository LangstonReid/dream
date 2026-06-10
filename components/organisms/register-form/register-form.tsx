"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { registerWithPassword } from "@/lib/supabase/actions";

const registerSchema = z
  .object({
    fullName: z
      .string()
      .min(1, { message: "Required." })
      .min(2, { message: "Full name must be at least 2 characters." }),
    email: z
      .string()
      .min(1, { message: "Required." })
      .email({ message: "Please enter a valid email address." }),
    password: z
      .string()
      .min(1, { message: "Required." })
      .min(8, { message: "Password must be at least 8 characters." })
      .regex(/[A-Z]/, {
        message: "Password must contain at least one uppercase letter.",
      })
      .regex(/[0-9]/, {
        message: "Password must contain at least one number.",
      }),
    confirmPassword: z.string().min(1, { message: "Required." }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterForm(): React.ReactElement {
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: "onSubmit",
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (data: RegisterFormValues) => {
    setServerError(null);
    const result = await registerWithPassword(
      data.fullName,
      data.email,
      data.password,
    );
    if (result?.error) {
      setServerError(result.error);
      return;
    }
    if (result?.successUrl) {
      toast.success("Account created! Please sign in to continue.");
      router.push(result.successUrl);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col w-full animate-[slideUp_0.6s_cubic-bezier(0.16,1,0.3,1)]"
    >
      {/* Full Name */}
      <FormField
        label="Full Name"
        type="text"
        placeholder="Jane Smith"
        id="fullName"
        autoComplete="name"
        error={errors.fullName?.message}
        {...register("fullName")}
      />

      {/* Email */}
      <FormField
        label="Email Address"
        type="email"
        placeholder="you@example.com"
        id="email"
        autoComplete="email"
        spellCheck={false}
        error={errors.email?.message}
        {...register("email")}
      />

      {/* Password */}
      <div className="relative">
        <FormField
          label="Password"
          type={showPassword ? "text" : "password"}
          placeholder="••••••••"
          id="password"
          autoComplete="new-password"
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

      {/* Confirm Password */}
      <div className="relative">
        <FormField
          label="Confirm Password"
          type={showConfirmPassword ? "text" : "password"}
          placeholder="••••••••"
          id="confirmPassword"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
        <button
          type="button"
          onClick={() => setShowConfirmPassword((v) => !v)}
          className="absolute right-3 top-[38px] text-muted-foreground hover:text-foreground transition-colors"
          tabIndex={-1}
          aria-label={showConfirmPassword ? "Hide password" : "Show password"}
        >
          {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>

      {serverError && (
        <p className="text-sm text-destructive mb-4 -mt-2 animate-[fadeIn_0.2s_ease]">
          {serverError}
        </p>
      )}

      <p className="text-xs text-muted-foreground/60 text-center mt-2 mb-3">
        Your information is private and never shared without your permission.
      </p>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={isSubmitting}
        className="w-full"
      >
        {isSubmitting ? "Creating account…" : "Create Account"}
      </Button>
    </form>
  );
}

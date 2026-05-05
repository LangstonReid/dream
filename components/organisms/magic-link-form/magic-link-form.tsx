"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { signInWithMagicLink } from "@/lib/supabase/actions";

const magicLinkSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email address" }),
});

type MagicLinkFormValues = z.infer<typeof magicLinkSchema>;

export function MagicLinkForm(): React.ReactElement {
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<MagicLinkFormValues>({
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (data: MagicLinkFormValues) => {
    setServerError(null);
    const result = await signInWithMagicLink(data.email);
    if (result?.error) {
      toast.error(result.error);
      setServerError(result.error);
      return;
    }
    toast.success("Magic link sent! Check your email.");
    setIsSubmitted(true);
  };

  const handleTryAnother = () => {
    setIsSubmitted(false);
    setServerError(null);
  };

  if (isSubmitted) {
    return (
      <div className="flex flex-col items-center text-center py-8">
        <h3 className="text-[28px] font-semibold text-foreground mb-3 tracking-tight">
          Check your email
        </h3>
        <p className="text-base text-muted-foreground mb-2 leading-relaxed">
          We sent a magic link to{" "}
          <span className="text-foreground font-medium">
            {getValues("email")}
          </span>
          .
        </p>
        <p className="text-sm text-muted-foreground mb-8">
          Click the link to sign in — no password needed.
        </p>
        <Button variant="outline" onClick={handleTryAnother}>
          Try another email
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col w-full">
      <FormField
        label="Email address"
        type="email"
        placeholder="you@example.com…"
        id="email"
        autoComplete="email"
        spellCheck={false}
        error={errors.email?.message}
        {...register("email")}
      />

      {serverError && (
        <p className="text-sm text-destructive mb-4 -mt-2 animate-[fadeIn_0.2s_ease]">
          {serverError}
        </p>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={isSubmitting}
        className="w-full mt-2"
      >
        {isSubmitting ? "Sending…" : "Send Magic Link"}
      </Button>
    </form>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  password: z
    .string()
    .min(1, { message: "Required." })
    .min(6, { message: "Password must be at least 6 characters long" }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function PasswordLoginForm(): React.ReactElement {
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (data: LoginFormValues) => {
    const result = await signInWithPassword(data.email, data.password);
    if (result?.error) {
      toast.error(result.error);
    } else if (result?.successUrl) {
      toast.success("Login successful. Welcome back!");
      router.push(result.successUrl);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className='flex flex-col w-full'>
      <FormField
        label='Email Address'
        type='email'
        placeholder='you@example.com'
        id='login-email'
        autoComplete='email'
        spellCheck={false}
        error={errors.email?.message}
        {...register("email")}
      />

      <FormField
        label='Password'
        type='password'
        placeholder='••••••••'
        id='password'
        autoComplete='password'
        error={errors.password?.message}
        {...register("password")}
      />

      <div className='flex justify-end -mt-3 mb-4'>
        <Link
          href='/forgot-password'
          className='text-sm text-foreground no-underline transition-colors duration-200 hover:text-primary font-medium'
        >
          Forgot password?
        </Link>
      </div>

      <Button
        type='submit'
        variant='primary'
        size='lg'
        disabled={isSubmitting}
        className='w-full'
      >
        {isSubmitting ? "Signing In…" : "Sign In"}
      </Button>
    </form>
  );
}

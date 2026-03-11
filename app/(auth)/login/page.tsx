'use client';

import Link from 'next/link';
import { useState } from 'react';

import { MagicLinkForm } from '@/components/organisms/magic-link-form/magic-link-form';
import { PasswordLoginForm } from '@/components/organisms/password-login-form/password-login-form';

export default function LoginPage(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<'password' | 'magic-link'>('password');

  return (
    <div className="flex flex-col w-full">
      {/* Header */}
      <div className="mb-9">
        <h1 className="text-[36px] font-bold tracking-[-0.04em] leading-[1.1] mb-2 bg-gradient-to-r from-primary via-[#ff7a9e] to-white bg-clip-text text-transparent">
          Welcome Back
        </h1>
        <p className="text-[15px] text-muted-foreground tracking-tight">Sign in to your account</p>
      </div>

      {/* Underline Tabs */}
      <div className="flex border-b border-border mb-7">
        <button
          type="button"
          onClick={() => setActiveTab('password')}
          className={[
            'flex-1 py-2.5 pb-3 text-sm font-medium cursor-pointer bg-transparent border-0 border-b-2 -mb-px tracking-tight transition-[color,border-color] duration-200',
            activeTab === 'password'
              ? 'border-primary text-foreground font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          ].join(' ')}
        >
          Password
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('magic-link')}
          className={[
            'flex-1 py-2.5 pb-3 text-sm font-medium cursor-pointer bg-transparent border-0 border-b-2 -mb-px tracking-tight transition-[color,border-color] duration-200',
            activeTab === 'magic-link'
              ? 'border-primary text-foreground font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          ].join(' ')}
        >
          Magic Link
        </button>
      </div>

      {/* Form content */}
      <div className="w-full animate-[tabFadeIn_0.25s_ease-out_both]" key={activeTab}>
        {activeTab === 'password' ? <PasswordLoginForm /> : <MagicLinkForm />}
      </div>

      {/* Footer */}
      <div className="mt-7 pt-5 border-t border-border text-center">
        <p className="text-sm text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="text-primary font-medium no-underline hover:opacity-80 hover:underline transition-opacity duration-200">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}

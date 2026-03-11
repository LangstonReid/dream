'use client';

import Link from 'next/link';
import { useState } from 'react';

import { MagicLinkForm } from '@/components/organisms/magic-link-form/magic-link-form';
import { PasswordLoginForm } from '@/components/organisms/password-login-form/password-login-form';

import styles from './page.module.css';

export default function LoginPage(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<'password' | 'magic-link'>('password');

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Welcome Back</h1>
        <p className={styles.subtitle}>Sign in to your account</p>
      </div>

      {/* Underline Tabs */}
      <div className={styles.tabsContainer}>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'password' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('password')}
        >
          Password
        </button>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'magic-link' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('magic-link')}
        >
          Magic Link
        </button>
      </div>

      {/* Render the selected form */}
      <div className={styles.formContent} key={activeTab}>
        {activeTab === 'password' ? <PasswordLoginForm /> : <MagicLinkForm />}
      </div>


      <div className={styles.footer}>
        <p className={styles.footerText}>
          Don&apos;t have an account?{' '}
          <Link href="/register" className={styles.link}>
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}

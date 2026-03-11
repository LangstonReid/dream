import Link from 'next/link';

import { RegisterForm } from '@/components/organisms/register-form/register-form';

import styles from './page.module.css';

export default function RegisterPage(): React.ReactElement {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Create Account</h1>
        <p className={styles.subtitle}>Join and start your creative journey.</p>
      </div>
      <RegisterForm />
      <div className={styles.footer}>
        <p className={styles.footerText}>
          Already have an account?{' '}
          <Link href="/login" className={styles.link}>
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

'use client';

import { useRouter } from 'next/navigation';

import { useAuth } from '@/lib/hooks/use-auth';
import { Button } from '@/components/atoms/button/button';

export default function DashboardPage(): React.ReactElement {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0b0b] flex items-center justify-center">
        <span className="text-muted-foreground text-sm animate-pulse">Loading…</span>
      </div>
    );
  }

  if (!user) {
    router.replace('/login');
    return <></>;
  }

  return (
    <div className="min-h-screen bg-[#0b0b0b] text-foreground">
      {/* Top bar */}
      <header className="border-b border-border px-6 py-4 flex items-center justify-between max-w-6xl mx-auto">
        <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-primary to-white bg-clip-text text-transparent">
          Dreams
        </span>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground truncate max-w-[200px]">{user.email}</span>
          <Button variant="outline" size="sm" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-6xl mx-auto px-6 py-16">
        <h1 className="text-4xl font-bold tracking-tight mb-3">
          Welcome back{user.email ? `, ${user.email.split('@')[0]}` : ''} 👋
        </h1>
        <p className="text-muted-foreground text-base mb-12">
          Your Dream dashboard is being built. More features coming soon.
        </p>

        {/* Placeholder cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {['Your Dreams', 'Your Gives', 'Your Matches'].map((label) => (
            <div
              key={label}
              className="bg-card border border-border rounded-xl p-6 flex flex-col gap-2"
            >
              <span className="text-xs text-muted-foreground uppercase tracking-widest">{label}</span>
              <span className="text-3xl font-bold text-foreground">—</span>
              <span className="text-sm text-muted-foreground">Coming soon</span>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

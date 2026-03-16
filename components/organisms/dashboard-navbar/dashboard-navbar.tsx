"use client";

import { Avatar } from "@/components/atoms/avatar";
import { useAuth } from "@/lib/hooks/use-auth";

interface DashboardNavbarProps {
  /** Title shown on the left side of the bar */
  pageTitle: string;
  /** Called when the mobile hamburger is clicked */
  onMenuToggle?: () => void;
}

export function DashboardNavbar({
  pageTitle,
  onMenuToggle,
}: DashboardNavbarProps): React.ReactElement {
  const { user } = useAuth();

  return (
    <header className='sticky top-0 z-30 w-full border-b border-border bg-[#0f0f0f]/80 backdrop-blur-md'>
      <div className='flex items-center gap-4 px-6 py-3'>
        {/* Mobile hamburger */}
        <button
          type='button'
          onClick={onMenuToggle}
          className='flex items-center justify-center w-8 h-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors lg:hidden'
          aria-label='Toggle sidebar'
        >
          <svg
            width='20'
            height='20'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
          >
            <line x1='3' y1='6' x2='21' y2='6' />
            <line x1='3' y1='12' x2='21' y2='12' />
            <line x1='3' y1='18' x2='21' y2='18' />
          </svg>
        </button>

        {/* Page title */}
        <div className='flex-1'>
          <h1 className='text-base font-semibold text-foreground tracking-tight'>
            {pageTitle}
          </h1>
        </div>

        {/* Right actions */}
        <div className='flex items-center gap-3'>
          {/* Notification bell */}
          <button
            type='button'
            className='relative flex items-center justify-center w-9 h-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors'
            aria-label='Notifications'
          >
            <svg
              width='18'
              height='18'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              strokeLinecap='round'
              strokeLinejoin='round'
            >
              <path d='M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9' />
              <path d='M13.73 21a2 2 0 0 1-3.46 0' />
            </svg>
            {/* Dot indicator */}
            <span className='absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary border-2 border-[#0f0f0f]' />
          </button>

          {/* User avatar */}
          <div className='flex items-center gap-2'>
            <Avatar email={user?.email} size='sm' />
            <span className='hidden sm:block text-xs text-muted-foreground max-w-[140px] truncate'>
              {user?.email}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

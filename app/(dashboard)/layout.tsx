import type { ReactNode } from 'react';

import { DashboardLayout } from '@/components/templates/dashboard-layout/dashboard-layout';

export default function Layout({ children }: { children: ReactNode }): React.ReactElement {
  return (
    <DashboardLayout pageTitle="Dashboard">
      {children}
    </DashboardLayout>
  );
}



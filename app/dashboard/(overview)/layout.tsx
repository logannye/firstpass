import { redirect } from 'next/navigation';
import { dashboardUser } from '@/lib/supabase/dashboard-user';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Reject a deleted account before the stream sends its HTTP status.
  if (!await dashboardUser()) redirect('/login');
  return children;
}

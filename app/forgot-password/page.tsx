import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/site/AuthShell';
import { ResetForm } from './ResetForm';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false, follow: false } };

export default function ForgotPassword() {
  return (
    <AuthShell
      title="Reset your password"
      lead="Enter the email you signed up with and we will send you a link to choose a new password."
      footer={<Link href="/login" className="font-semibold text-chrome underline-offset-4 hover:underline">Back to sign in</Link>}
    >
      <ResetForm />
    </AuthShell>
  );
}

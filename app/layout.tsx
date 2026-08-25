import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'firstpass',
  description: 'Practice blocks in a faithful replica of the Step 1 exam interface.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}

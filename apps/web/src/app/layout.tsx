import type { Metadata } from 'next';
import './globals.css';
import { publicEnv } from '@/lib/env';

export const metadata: Metadata = {
  title: `${publicEnv.NEXT_PUBLIC_APP_NAME} — GST Invoicing & Payment Follow-Up`,
  description:
    'Lightweight, GST-aware invoicing and payment follow-up SaaS for freelancers and small businesses.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

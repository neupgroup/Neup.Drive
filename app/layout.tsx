import { Suspense } from 'react';
import type { Metadata } from 'next';
import './globals.css';
import NeupRootLayout from '@neup/components/layout/RootLayout';
import AppLayoutServer from './layout.server';

export const metadata: Metadata = {
  title: 'Neup.Drive',
  description: 'Secure cloud storage and collaboration platform.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased">
        <NeupRootLayout>
          <Suspense fallback={null}>
            <AppLayoutServer>{children}</AppLayoutServer>
          </Suspense>
        </NeupRootLayout>
      </body>
    </html>
  );
}

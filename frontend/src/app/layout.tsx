import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'PropertySphere · Smart Property & Rental Lifecycle Platform',
  description:
    'Modern property listings, rental lifecycle, geospatial analytics, RBAC security, and facility management platform.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen antialiased selection:bg-neon/30 selection:text-white`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

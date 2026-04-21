import type { Metadata } from 'next';
import { TopBar } from '@/components/TopBar';
import './globals.css';

export const metadata: Metadata = {
  title: 'Web Risk Portal',
  description: 'Dashboard operasi untuk melaporkan URL berbahaya ke Google Web Risk API.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="app">
          <TopBar />
          {children}
        </div>
      </body>
    </html>
  );
}

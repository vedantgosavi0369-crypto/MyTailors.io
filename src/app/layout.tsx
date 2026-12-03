import type { Metadata } from 'next';
import { Playfair_Display, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';

const playfair = Playfair_Display({
  variable: '--font-serif',
  subsets: ['latin'],
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  variable: '--font-sans',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'VÉLORÉ × trialRoom.ai — Bespoke Garment Fit Atelier',
  description:
    'Haute couture & ready-to-wear sizing engine. Deterministic ease calculations and AI-driven sizing crafted for the modern wardrobe.',
  keywords: ['size finder', 'clothing fit', 'luxury fashion', 'trial room', 'ai fashion', 'size calculator'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${jakarta.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#09090b] text-[#f4efea] font-sans selection:bg-[#c5a880]/30 selection:text-[#f4efea]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

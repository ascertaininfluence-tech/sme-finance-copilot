import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SME Finance Copilot — AI-Powered Financial Intelligence for Bangladesh',
  description: 'Know Your Numbers. Protect Your Cash Flow. Grow Smarter. AI-powered financial intelligence platform for small businesses in Bangladesh.',
  openGraph: {
    title: 'SME Finance Copilot — AI-Powered Financial Intelligence for Bangladesh',
    description: 'Know Your Numbers. Protect Your Cash Flow. Grow Smarter. AI-powered financial intelligence platform for small businesses in Bangladesh.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SME Finance Copilot — AI-Powered Financial Intelligence for Bangladesh',
    description: 'Know Your Numbers. Protect Your Cash Flow. Grow Smarter. AI-powered financial intelligence platform for small businesses in Bangladesh.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className="h-full bg-slate-950 text-slate-100 antialiased">
      <body
        className="min-h-full flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}

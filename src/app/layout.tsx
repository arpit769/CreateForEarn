import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthHashListener } from "@/components/AuthHashListener";
import { TopProgressBar } from "@/components/TopProgressBar";
import GlobalAlertModal from "@/components/GlobalAlertModal";
import { Suspense } from "react";

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
  fallback: ['system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
});


export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "CreateForEarn — Reddit Workforce Platform",
  description: "The professional platform for Reddit task management. Earn money by completing community-building tasks, submit proof, and get paid directly to your bank or crypto wallet.",
  keywords: "reddit, workforce, earn money, community builder, tasks, createforearn",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`h-full ${inter.variable}`} data-scroll-behavior="smooth">
      <body style={{ minHeight: '100vh' }}>
        <ThemeProvider>
          <Suspense fallback={null}>
            <TopProgressBar />
          </Suspense>
          <AuthHashListener />
          <GlobalAlertModal />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/context/theme-context";
import { ToastProvider } from "@/context/toast-context";
import { DashboardProvider } from "@/context/dashboard-context";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ASTRO — Premium SaaS Admin Dashboard",
  description:
    "An intelligent, calm, and high-performance project management dashboard built with Next.js, Tailwind CSS, and Google Antigravity design principles.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body className="font-sans antialiased bg-[#F5F7F6] dark:bg-[#0B110E] text-neutral-900 dark:text-neutral-100 min-h-screen">
        <ThemeProvider>
          <ToastProvider>
            <DashboardProvider>{children}</DashboardProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

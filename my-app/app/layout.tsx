import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import PwaRuntime from "@/app/components/pwa-runtime";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Kito — Proforma workspace for Ugandan businesses",
  description: "Prepare clear UGX proformas with VAT, mobile money details, and print-ready sharing.",
  applicationName: "Kito",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Kito",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/kito-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/kito-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/kito-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f7f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1b17" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <PwaRuntime />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}

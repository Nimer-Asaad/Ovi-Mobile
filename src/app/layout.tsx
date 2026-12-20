import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Cairo, Inter } from "next/font/google";
import { NavigationProgress } from "@/components/layout/NavigationProgress";
import { SupportBanner } from "@/components/admin/users/SupportBanner";
import {Install} from "@/components/layout/Install";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-arabic",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ovi Mobile",
  icons:{apple:"/ovi-180.png"},
  appleWebApp:{capable:true,title:"Ovi Mobile"},
  description: "إكسسوارات موبايل مميزة — بيع بالتجزئة والجملة",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

/**
 * Root layout. Arabic RTL is the default document direction; a language
 * switcher / LTR mode is a Phase 10 (i18n polish) concern, not Phase 1.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} ${inter.variable}`}>
      <body className="font-arabic">
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <Install/>
        <SupportBanner />
        {children}
      </body>
    </html>
  );
}

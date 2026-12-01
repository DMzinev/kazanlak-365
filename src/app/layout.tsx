import type { Metadata, Viewport } from "next";
import { Lora, Manrope } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/components/LanguageProvider";
import { Navbar } from "@/components/Navbar";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { Footer } from "@/components/Footer";

const lora = Lora({
  subsets: ["latin", "cyrillic"],
  variable: "--font-display",
  weight: ["500", "600", "700"],
});

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Казанлък 365 | Туристически пътеводител и дигитален паспорт",
  description:
    "Открий забележителности, събития, туристически маршрути и местни производители в Община Казанлък.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#9E2A45",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bg" className={`${lora.variable} ${manrope.variable}`}>
      <body className="min-h-screen bg-limestone text-ink antialiased">
        <LanguageProvider>
          <Navbar />
          <main className="min-h-[calc(100vh-14rem)]">{children}</main>
          <Footer />
          <MobileBottomNav />
        </LanguageProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "./globals.css";
import RegisterServiceWorker from "@/components/RegisterServiceWorker";

export const metadata: Metadata = {
  title: "IG Scheduler",
  description: "Instagramビジネスアカウント向け投稿予約・下書き管理アプリ",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "IGSched",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
    icon: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#111111",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className="min-h-screen bg-gray-50 pt-safe-top">
        <RegisterServiceWorker />
        {children}
      </body>
    </html>
  );
}

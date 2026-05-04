import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "my9places — あなたを作った9つの場所",
  description:
    "あなたを作った9つの場所を、写真と地図で残す。9枚の場所カードでつくる自己紹介。",
};

export const viewport: Viewport = {
  themeColor: "#050505",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja" className="h-dvh max-h-dvh overflow-hidden">
      <body className="h-full overflow-hidden bg-ink-950 text-ink-50">{children}</body>
    </html>
  );
}

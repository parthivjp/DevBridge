import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DevBridge",
  description: "Private mentor and student coding sessions"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}

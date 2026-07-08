import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SRTBurma | Burmese Subtitle Translator",
  description:
    "Translate English SRT subtitle files into Burmese while preserving timestamps, indexes, and subtitle structure.",
  icons: {
    icon: "/favicon.png",
    shortcut: "/favicon.png",
    apple: "/favicon.png"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

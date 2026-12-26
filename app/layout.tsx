import type { Metadata, Viewport } from "next";
import "@fontsource/unbounded/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-500.css";
import "@fontsource/plus-jakarta-sans/latin-700.css";
import "./globals.css";

export const metadata: Metadata = { title: "Rapikas", description: "Catat duit masuk dan keluar, lengkap dengan pembaca bukti transfer." };
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#d8c7ff" }, { media: "(prefers-color-scheme: dark)", color: "#1c1033" }] };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}

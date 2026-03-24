import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ToastProvider } from "@/components/shared/Toast";
import { TextSizeProvider } from "@/components/shared/TextSizeProvider";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ImmoVerwalt",
  description: "Immobilienverwaltung für Senioren",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="de">
      <body className={geistSans.className}>
        <TextSizeProvider>
          <ToastProvider>{children}</ToastProvider>
        </TextSizeProvider>
      </body>
    </html>
  );
}

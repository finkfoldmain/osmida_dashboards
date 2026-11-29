import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata: Metadata = {
  metadataBase: new URL("https://realestate.osmida.com"),
  title: {
    default: "Osmida Real Estate AI — 24/7 WhatsApp Lead & Site Visit Automation",
    template: "%s | Osmida Real Estate AI",
  },
  description:
    "Osmida Real Estate AI helps builders, developers, and sales teams qualify property buyers 24/7 on WhatsApp, book site visits automatically, and manage leads from one executive dashboard.",
  keywords: [
    "Osmida Real Estate",
    "Osmida AI",
    "Real Estate WhatsApp AI",
    "Real Estate Lead Automation",
    "Site Visit Booking Bot",
    "Builder CRM India",
    "WhatsApp AI for Real Estate Developers",
    "Property Lead Qualification AI",
  ],
  authors: [{ name: "Osmida" }],
  creator: "Osmida",
  publisher: "Osmida",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://realestate.osmida.com",
    siteName: "Osmida Real Estate AI",
    title: "Osmida Real Estate AI — 24/7 WhatsApp Lead & Site Visit Automation",
    description:
      "Qualify property buyers 24/7 on WhatsApp, sync site visits automatically, and empower Owners, Project Managers, and Sales Agents.",
    images: [
      {
        url: "/logo.png",
        width: 512,
        height: 512,
        alt: "Osmida Real Estate AI",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Osmida Real Estate AI — 24/7 WhatsApp Lead & Site Visit Automation",
    description:
      "24/7 WhatsApp AI lead qualification, automated site visit scheduling, and multi-role builder dashboards.",
    images: ["/logo.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/favicon.jpg',
    apple: '/favicon.jpg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

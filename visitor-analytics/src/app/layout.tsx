import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { BASE_PATH } from "@/lib/config";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "cyrillic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = "https://www.hostai.kz";
const appPath = `${BASE_PATH || ""}/`.replace(/\/{2,}/g, "/") || "/";
const appUrl = `${siteUrl}${appPath}`;
const iconBase = `${siteUrl}${BASE_PATH || ""}`;

export const viewport: Viewport = {
  themeColor: "#0a332c",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Host AI · Аналитика посетителей",
    template: "%s · Host AI",
  },
  description:
    "Рабочее пространство Host AI: обзор базы посетителей, профили, частота визитов и повторяющиеся временные паттерны для кафе, ресторанов и ритейла в СНГ.",
  applicationName: "Host AI",
  authors: [{ name: "Host AI", url: siteUrl }],
  creator: "Host AI",
  publisher: "Host AI",
  keywords: [
    "Host AI",
    "видеоаналитика",
    "аналитика посетителей",
    "HoReCa",
    "visitor analytics",
    "AI video analytics",
    "Казахстан",
    "СНГ",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  alternates: {
    canonical: appPath,
    languages: {
      ru: appPath,
      en: appPath,
    },
  },
  icons: {
    icon: [
      { url: `${iconBase}/favicon.ico`, sizes: "32x32", type: "image/png" },
      { url: `${iconBase}/favicon-32.png`, sizes: "32x32", type: "image/png" },
      { url: `${iconBase}/favicon-16.png`, sizes: "16x16", type: "image/png" },
      { url: `${iconBase}/logo.svg`, type: "image/svg+xml" },
    ],
    apple: [
      {
        url: `${iconBase}/apple-touch-icon.png`,
        sizes: "180x180",
        type: "image/png",
      },
    ],
    shortcut: [`${iconBase}/favicon.ico`],
  },
  openGraph: {
    type: "website",
    locale: "ru_KZ",
    alternateLocale: ["en_US", "ru_RU"],
    url: appUrl,
    siteName: "Host AI",
    title: "Host AI · Аналитика посетителей",
    description:
      "Обзор базы посетителей, профили и паттерны визитов для HoReCa и ритейла. ИИ-видеоаналитика на уже стоящих камерах.",
    images: [
      {
        url: `${siteUrl}/img/guest-entering.png`,
        alt: "Host AI — ИИ-узнаваемость посетителей на точке обслуживания",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Host AI · Visitor Analytics",
    description:
      "Manager workspace for visitor base health, profiles and visit patterns — AI video analytics for hospitality & retail in CIS.",
    images: [`${siteUrl}/img/guest-entering.png`],
  },
  category: "business",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <QueryProvider>
            {children}
            <Toaster />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

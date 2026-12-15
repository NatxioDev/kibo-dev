import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter_Tight } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { LiquidLensFilter } from "@/components/ui/LiquidLensFilter";
import { DependencyProvider } from "@/core/context/dependency/Dependency.provider";
import { ClarityInit } from "@/features/analytics/components/ClarityInit";
import { WhatsNewDialog } from "@/features/changelog/components/WhatsNewDialog";
import { ConnectionStatusBanner } from "@/features/offline/components/ConnectionStatusBanner";
import { OutboxSyncer } from "@/features/offline/components/OutboxSyncer";
import { InstallPromptListener } from "@/features/install/components/InstallPromptListener";
import { PushSubscriptionResync } from "@/features/notifications/components/PushSubscriptionResync";
import { ServiceWorkerRegistrar } from "@/features/pwa/components/ServiceWorkerRegistrar";
import { splashStartupImages } from "@/features/pwa/splashScreens";
import { AppTopBarWrapper } from "@/features/settings/components/AppTopBarWrapper";
import { Toaster } from "@/components/ui/Toast";
import { ThemeProvider } from "@/features/theme/ThemeProvider";
import { ThemeScript } from "@/features/theme/ThemeScript";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const DESCRIPTION = "Tu gestor personal de gastos: registra, divide con amigos y entiende a dónde va tu dinero.";

export const metadata: Metadata = {
  title: "Kibo",
  description: DESCRIPTION,
  applicationName: "Kibo",
  openGraph: {
    type: "website",
    siteName: "Kibo",
    title: "Kibo",
    description: DESCRIPTION,
    locale: "es_BO",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kibo",
    description: DESCRIPTION,
  },
  icons: {
    icon: [
      { url: "/brand/favicon-v3.svg", type: "image/svg+xml" },
      { url: "/brand/favicon-32-v3.png", sizes: "32x32", type: "image/png" },
    ],
    apple: { url: "/brand/app-icon-180-v3.png", sizes: "180x180" },
  },
  appleWebApp: {
    capable: true,
    title: "Kibo",
    startupImage: splashStartupImages(),
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3ecd9" },
    { media: "(prefers-color-scheme: dark)", color: "#14120d" },
  ],
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} ${interTight.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <LiquidLensFilter />
        <InstallPromptListener />
        <ServiceWorkerRegistrar />
        <PushSubscriptionResync />
        <div aria-hidden className="app-blobs motion-safe:animate-blobs" />
        <ThemeProvider>
          <MotionProvider>
            <DependencyProvider>
              <AppTopBarWrapper />
              {children}
              <WhatsNewDialog />
              <Toaster />
              <ConnectionStatusBanner />
              <OutboxSyncer />
            </DependencyProvider>
          </MotionProvider>
        </ThemeProvider>
        <Analytics />
        <ClarityInit />
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Outfit } from "next/font/google";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { themeBootScript } from "@/lib/theme";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/site";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-outfit",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="overflow-x-clip bg-obsidian" suppressHydrationWarning>
      <head>
        {/* Apply the chosen colour theme before the page paints (see lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        {/* Show the opening animation once per browser session (key: INTRO_SEEN_KEY in IntroPage). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{var p=/[?&]intro=preview/.test(location.search);if(p)document.documentElement.classList.add("intro-preview");else if(sessionStorage.getItem("lyrish_intro_v3"))document.documentElement.classList.add("intro-seen")}catch(e){}',
          }}
        />
      </head>
      <body
        className={`${outfit.variable} ${cormorant.variable} flex min-h-screen flex-col overflow-x-clip font-sans antialiased text-ink`}
      >
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import localFont from "next/font/local";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { NAV_SCRIPT } from "@/lib/nav-mode";

// Space Grotesk (SIL OFL 1.1, github.com/floriankarsten/space-grotesk; license in assets/fonts) for titles, navigation,
// tabs, buttons, labels and champion names. Self-hosted and preloaded by the build; nothing loads from a font CDN.
const grotesk = localFont({
  src: "../assets/fonts/SpaceGrotesk-Variable.woff2",
  weight: "300 700",
  variable: "--font-grotesk",
  display: "swap",
  fallback: ["Inter Variable", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: { default: "Draft Assistant", template: "%s · Draft Assistant" },
  description: "League of Legends drafting tool. Fan project, not endorsed by Riot Games.",
  robots: { index: false, follow: false },
  // Home Screen title and standalone launch on iOS; the icon is app/apple-icon.png and the identity is app/manifest.ts.
  appleWebApp: { capable: true, title: "Draft Assistant", statusBarStyle: "default" },
};

// Runs before first paint so a saved (or OS) theme never flashes the other one.
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t;var m=document.getElementById("theme-color");if(m)m.content=t==="dark"?"#090A0C":"#FFF8EE"}catch(e){document.documentElement.dataset.theme="light"}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={grotesk.variable} suppressHydrationWarning>
      <head>
        {/* the phone browser bar follows the theme; the script below and ThemeToggle keep it in step (/ui-lint, Dec 7) */}
        <meta name="theme-color" id="theme-color" content="#FFF8EE" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* the Home Screen app opens with the bottom bar, never the menu button first (lib/nav-mode.ts) */}
        <script dangerouslySetInnerHTML={{ __html: NAV_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

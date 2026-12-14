import Link from "next/link";
import { ScrollKeeper } from "@/components/ScrollKeeper";
import { EdgeFade } from "@/components/EdgeFade";
import { SlideSelection } from "@/components/SlideSelection";
import { RouteFade } from "@/components/RouteFade";
import { PressFeedback } from "@/components/PressFeedback";
import { ConfirmPin } from "@/components/ConfirmPin";
import { Sidebar } from "@/components/Sidebar";
import { TipLayer } from "@/components/TipLayer";
import { UpdateNotice } from "@/components/UpdateNotice";
import { InstallBanner } from "@/components/InstallBanner";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <Sidebar />
      <div className="main-col">
        <main className="main" id="main" tabIndex={-1}>{children}</main>
        <footer className="site-foot">
          Draft Assistant was created under Riot Games&apos; &quot;Legal Jibber Jabber&quot; policy using assets owned by Riot Games.
          Riot Games does not endorse or sponsor this project. Gen.G and GenRang are trademarks of Gen.G Esports and
          the Bilibili Gaming logo is a trademark of Bilibili Gaming; this project is not affiliated with either team.
          <nav className="site-foot-links" aria-label="Site information">
            <Link href="/about/">About &amp; data</Link>
            <Link href="/about/#privacy">Privacy</Link>
            <a href="https://github.com/adequate-alan/lol-drafting" target="_blank" rel="noopener noreferrer">GitHub</a>
          </nav>
        </footer>
      </div>
      <UpdateNotice />
      <InstallBanner />
      <TipLayer />
      <ScrollKeeper />
      <EdgeFade />
      <SlideSelection />
      <RouteFade />
      <PressFeedback />
      <ConfirmPin />
    </div>
  );
}

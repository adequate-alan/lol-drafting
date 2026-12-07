import { PageHeader } from "@/components/ui";

// About & data (alan, 2026-12-07, site review): privacy note, terms and data credits in one static page.
// No popups or banners; linked from the site footer. Update it when a data source or a browser-storage use changes.
export const metadata = { title: "About & data" };

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function About() {
  return (
    <>
      <PageHeader title="About & data" desc="A free, noncommercial League of Legends fan project. Last updated December 7, 2026." />
      <div className="about">
        <h2 id="privacy">Privacy</h2>
        <p>Draft Assistant has no accounts, analytics, advertising or cookies, and nothing you do here is sent to me.</p>
        <ul>
          <li><b>Saved in your browser:</b> your theme, your role, the auto-builds setting, pinned players, recently viewed builds, the drawer width and a short-lived note of when the pro data last refreshed. Clear this site&apos;s data in your browser settings to remove them.</li>
          <li><b>Services your browser contacts:</b> Riot Games&apos; Data Dragon (champion and item images), GitHub&apos;s API (to show when the pro data last refreshed) and GitHub Pages, which hosts the site. Like any website request, they can see your IP address and browser details under their own privacy policies.</li>
        </ul>
        <p>Questions or requests: <a href="mailto:al085086@ucf.edu">al085086@ucf.edu</a>.</p>

        <h2 id="terms">Terms</h2>
        <ul>
          <li><b>Opinion, not advice.</b> Recommendations, saved synergies and draft logic are my own judgment, supported by the evidence shown next to them. Statistics come from third parties and can be incomplete or out of date.</li>
          <li><b>No warranty.</b> The site is provided as is, for personal, noncommercial use.</li>
          <li><b>Ownership.</b> Draft Assistant was created under Riot Games&apos; &quot;Legal Jibber Jabber&quot; policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project. Team names, logos and player photos belong to their respective owners. The site&apos;s code and analysis are &copy; 2026 Alan Muniz.</li>
          <li><b>Removal requests.</b> If you own content shown here and want it removed, email <a href="mailto:al085086@ucf.edu">al085086@ucf.edu</a> and I&apos;ll take care of it promptly.</li>
        </ul>

        <h2 id="data">Data &amp; attributions</h2>
        <ul>
          <li><b>Riot Games</b>: champion and item images and data from <a href="https://developer.riotgames.com/docs/lol#data-dragon" {...ext}>Data Dragon</a>, and official patch notes from <a href="https://www.leagueoflegends.com/" {...ext}>leagueoflegends.com</a>.</li>
          <li><b>Games of Legends (Gol.gg)</b>: professional match results, drafts and builds, each linked to its game page (<a href="https://gol.gg/" {...ext}>gol.gg</a>).</li>
          <li><b>DPM.LOL</b>: ranked lane-matchup rows (Emerald+) and player photos, credited where they appear (<a href="https://dpm.lol/" {...ext}>dpm.lol</a>).</li>
          <li><b>Analyst commentary</b>: notes on public videos by their creators, each linked to the original video.</li>
          <li><b>Fonts</b>: Space Grotesk, Inter and JetBrains Mono, under the SIL Open Font License, served from this site.</li>
        </ul>
        <p>Gen.G and GenRang are trademarks of Gen.G Esports and the Bilibili Gaming logo is a trademark of Bilibili Gaming; this project is not affiliated with either team.</p>
      </div>
    </>
  );
}

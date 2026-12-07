// Creator lane tips for the open champion (alan, 2026-12-07): when it is strong, when it is weak and one trick against
// it, paraphrased from one video and credited to it with the moment. Attributed opinion, display only: its own block,
// never part of Synergy, Pro evidence or Logic, and never read by a score.
import { Section, roleName } from "@/components/drawer/parts";
import { shortDate } from "@/lib/evidence";
import type { CardTip } from "@/lib/champion-tips";

export function PlayingAgainst({ tip, name }: { tip?: CardTip; name: string }) {
  if (!tip) return null;
  return (
    <Section layer="guide" title={`Playing against ${name}`} end={<span className="xs faint">{roleName(tip.role)} lane</span>} className="dw-against">
      <dl className="dw-tips small">
        <dt className="t-strong">Strong</dt><dd>{tip.strength}</dd>
        <dt className="t-weak">Weak</dt><dd>{tip.weakness}</dd>
        <dt className="t-trick">Trick</dt><dd>{tip.trick}</dd>
      </dl>
      <p className="xs muted dw-tip-credit">
        {tip.creator}&apos;s read · <a href={tip.href} target="_blank" rel="noopener noreferrer" title={`${tip.title} (${shortDate(tip.uploaded)})`}>Watch at <span className="tnum">{tip.time}</span> ↗</a>
      </p>
    </Section>
  );
}

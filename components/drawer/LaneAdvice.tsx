"use client";
// Lane advice for the open champion in the open role (alan, 2026-12-07 and 2026-12-29): how to play against it (what to
// watch, the window, one trick) and, for a bot laner, how to play it (lane type, win condition, support styles). Tips from
// a video are paraphrased and credited with the moment. Attributed opinion and general reasoning, display only: its own
// block, never part of Synergy, Pro evidence or Counters, and never read by a score.
import { Disclosure } from "@/components/Disclosure";
import { Section, roleName } from "@/components/drawer/parts";
import { shortDate } from "@/lib/evidence";
import type { Credit, RoleAdvice } from "@/lib/champion-tips";

const Watch = ({ credit }: { credit: Credit }) => (
  <a href={credit.href} target="_blank" rel="noopener noreferrer" title={`${credit.title}${credit.uploaded ? ` (${shortDate(credit.uploaded)})` : ""}`}>Watch at <span className="tnum">{credit.time}</span> ↗</a>
);

export function LaneAdvice({ advice, name }: { advice?: RoleAdvice; name: string }) {
  if (!advice) return null;
  const { tip, playing, checked } = advice;
  const lane = tip?.lanes[0] ?? "BOT";
  return (
    <Section layer="guide" title="Lane advice" end={<span className="xs faint">{roleName(lane)}{lane === "SUPPORT" ? "" : " lane"}</span>} className="dw-against">
      {tip && (
        <div className="dw-lane">
          <h3 className="dw-lane-head">Playing against {name}</h3>
          <dl className="dw-tips small">
            <dt className="t-strong">Watch{tip.spell && <> <abbr className="dw-key" title={`${tip.spell.key}: ${tip.spell.name}`}>{tip.spell.key}</abbr></>}</dt><dd>{tip.strength}</dd>
            <dt className="t-weak">Window</dt><dd>{tip.weakness}</dd>
            <dt className="t-trick">Trick</dt><dd>{tip.trick}</dd>
          </dl>
          {tip.partners && <Disclosure summary="How lane partners change it"><p className="small">{tip.partners}</p></Disclosure>}
          <p className="xs muted dw-tip-credit">
            {tip.credit ? <>{tip.credit.creator}&apos;s read · <Watch credit={tip.credit} /></> : "Written from the ability text"} · Kit basics checked on <span className="tnum">{checked}</span>
            {tip.unconfirmed && <span className="dw-tip-open">Creator&apos;s claim, not in Riot&apos;s text: {tip.unconfirmed}.</span>}
          </p>
        </div>
      )}
      {playing && (
        <div className="dw-lane">
          <h3 className="dw-lane-head">Playing {name}</h3>
          <dl className="dw-tips small">
            <dt>Type</dt><dd>{playing.types.join(", also ")}</dd>
            <dt>Wins by</dt><dd>{playing.win}</dd>
            <dt>Support</dt><dd><b>{playing.supports.join(" · ")}.</b> {playing.why}</dd>
          </dl>
          <Disclosure summary="When this changes"><p className="small">{playing.changes}</p></Disclosure>
          {playing.credit && <p className="xs muted dw-tip-credit">Lane type from {playing.credit.creator} · <Watch credit={playing.credit} /></p>}
        </div>
      )}
    </Section>
  );
}

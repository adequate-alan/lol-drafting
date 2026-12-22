"use client";
// One quiet line under the board when both sides of a lane are locked: what the DPM.LOL matchup data says about each
// lane (alan, 2026-10-22). Counter evidence only, apart from Synergy and the Comp Check read; never a score or an order.
// Each chip opens its evidence: sample, patch, bracket, source, and whether it was read from the enemy's side.
import { LANE_VERDICT_LABEL, type LaneMatchup } from "@/lib/counters";
import { DPM_MIN_GAMES } from "@/lib/counters";
import type { CounterFreshness } from "@/lib/counter-freshness";
import { patchLabel } from "@/lib/patch";
import Link from "next/link";
import { explorerHref } from "@/lib/pairings";
import { topMatchupsHref } from "@/lib/top-matchups";
import { Popover } from "./Popover";
import { fullDate } from "@/lib/evidence";

const ROLE_SHORT = { TOP: "Top", JUNGLE: "Jungle", MID: "Mid", BOT: "Bot", SUPPORT: "Support" } as const;
/** The board column each lane sits under. */
const LANE_COLUMN = { TOP: 1, JUNGLE: 2, MID: 3, BOT: 4, SUPPORT: 5 } as const;

/** Caveats that hold for all five lanes, so the row may say them once. Fewer than five reads never share a caveat. */
export function sharedCaveats(reads: Pick<LaneMatchup, "role" | "stale">[], unconfirmed: Partial<Record<LaneMatchup["role"], boolean>> = {}): { stale: boolean; likely: boolean } {
  const all = reads.length === 5;
  return { stale: all && reads.every((m) => !!m.stale), likely: all && reads.every((m) => !!unconfirmed[m.role]) };
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function LaneMatchups({ reads, names, fresh, unconfirmed = {}, top }: {
  reads: LaneMatchup[]; names: Record<string, string>; fresh?: CounterFreshness;
  /** My locked top laner (alan, 2026-11-14): links to its lane matchups and its junglers, with or without an enemy top. */
  top?: { id: string; jungle?: string };
  unconfirmed?: Partial<Record<LaneMatchup["role"], boolean>>; // the enemy champion was placed automatically: a likely opponent, not a confirmed one
}) {
  if (!reads.length && !top) return null;
  const n = (id: string) => names[id] ?? id;
  // A caveat is said once for the row only when it is true of all five lanes (alan, 2026-12-08, audit M2); otherwise
  // each lane keeps its own. The evidence card always keeps the lane's own patch, sample and role note.
  const shared = sharedCaveats(reads, unconfirmed);
  const more = top && (
    <span className="lane-reads-more">
      <span className="lane-read-role">{n(top.id)}</span>{" "}
      <Link href={topMatchupsHref(top.id)} title={`${n(top.id)}'s favourable and difficult lane opponents, from ranked matchup data and the kits`}>lane matchups</Link>
      {" · "}
      <Link href={explorerHref(top.id, top.jungle, undefined, "top-jungle")} title={`Junglers for ${n(top.id)}: saved pairings, pro pairs and the gank plan with each. Opens Draft Insights; your draft stays as it is.`}>jungle partners</Link>
    </span>
  );
  return (
    <div className={`lane-reads${shared.stale ? " all-stale" : ""}${shared.likely ? " all-likely" : ""}`} role="group" aria-label="Lane matchups from DPM.LOL">
      {reads.length > 0 && <span className="lane-reads-k">Lane matchups</span>}
      {reads.length > 0 && <div className="lane-cells">
      {reads.map((m) => (
        <div key={m.role} className="lane-cell" style={{ gridColumn: LANE_COLUMN[m.role] }}>
        <Popover label={`${ROLE_SHORT[m.role]} matchup: ${n(m.mine)} vs ${n(m.theirs)}`} triggerClass={`lane-read ${m.verdict}`} className="ce"
          trigger={<><span className="lane-read-role">{ROLE_SHORT[m.role]}</span> <span className="lane-read-v">{LANE_VERDICT_LABEL[m.verdict]}{m.winRate != null && m.verdict !== "no-data" && m.verdict !== "insufficient" ? <span className="mono"> {pct(m.winRate)}</span> : null}</span>{m.stale ? <span className="lane-cav stale"><span className="lane-cav-dot"> · </span>older patch</span> : null}{unconfirmed[m.role] ? <span className="lane-cav likely faint"><span className="lane-cav-dot"> · </span>likely opponent</span> : null}</>}>
          {() => (
            <div className="ce-card">
              <header className="pop-head"><span className="pop-title counter">Lane matchup</span><span>{LANE_VERDICT_LABEL[m.verdict]}{m.strong ? " · strong" : ""}</span></header>
              <p className="pop-sub">{n(m.mine)} (yours) against {n(m.theirs)} in {ROLE_SHORT[m.role].toLowerCase()}.{unconfirmed[m.role] ? ` ${n(m.theirs)} was placed in ${ROLE_SHORT[m.role].toLowerCase()} automatically: the likely lane opponent, role not confirmed.` : ""}</p>
              <dl className="pop-kv">
                {m.verdict === "no-data" ? <><dt>Matchup</dt><dd>No DPM.LOL row for this pair yet. A gap in our data, not a read on the lane.</dd></> : <>
                  <dt>Matchup</dt>
                  <dd><a href={m.url} target="_blank" rel="noopener noreferrer" title={`DPM.LOL, collected ${m.updated && fullDate(m.updated)}`}>DPM.LOL</a> {n(m.mine)} <span className="mono">{pct(m.winRate!)}</span> over <span className="mono">{m.games!.toLocaleString("en-US")}</span> games · <span className="mono">{patchLabel(m.patch!)}</span>{m.rank ? ` · ${m.rank}` : ""}</dd>
                  {m.verdict === "insufficient" && <><dt>Sample</dt><dd>Under {DPM_MIN_GAMES} games: preliminary, not a verdict.</dd></>}
                  {m.inverted && <><dt>Read from</dt><dd>{n(m.theirs)}&apos;s page, turned round: the same games, not a second source.</dd></>}
                  {m.stale && <><dt>Older patch</dt><dd>Collected on <span className="mono">{patchLabel(m.patch!)}</span>{fresh?.newest ? <> (current <span className="mono">{patchLabel(fresh.newest)}</span>)</> : ""}: may no longer reflect current balance.</dd></>}
                </>}
                {m.note && <><dt>Limits</dt><dd>{m.note}</dd></>}
                {m.role === "TOP" && <><dt>Read more</dt><dd><Link href={topMatchupsHref(m.mine, m.theirs)}>Kit read and what a jungler changes</Link>{unconfirmed.TOP ? `, if ${n(m.theirs)} is their top` : ""}</dd></>}
              </dl>
              <footer className="pop-foot"><span>Ranked matchup data only, apart from Synergy and Comp Check; never part of any score or order. 48–52% reads as even.</span></footer>
            </div>
          )}
        </Popover>
        </div>
      ))}
      </div>}
      {(shared.stale || shared.likely) && (
        <span className="lane-shared">
          All five lanes: {[shared.stale && "older patch", shared.likely && "likely opponents, roles not confirmed"].filter(Boolean).join(" · ")}
        </span>
      )}
      {more}
    </div>
  );
}

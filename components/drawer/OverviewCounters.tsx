"use client";
// Measured counters on the Overview (alan, 2026-12-29), beside Synergy: who this champion does well and badly into in the
// open role, as chips with the actual win rate. A chip opens its reason in place (win rate, games, patch, rank, and a
// reading of the stored kits); only "View <champion>" leaves the card's champion. DPM.LOL data, never a score.
import { useId, useState } from "react";
import { ChampIcon } from "@/components/ChampIcon";
import { Fold } from "@/components/Fold";
import { Section, roleName } from "@/components/drawer/parts";
import { shortDate } from "@/lib/evidence";
import { matchupRead, NO_READ_TEXT, READ_DISCLAIMER, UNREAD_TEXT, type MatchupBook } from "@/lib/matchup-read";
import { counterKey, isOlder, type CounterRow, type OverviewCounters as Data } from "@/lib/overview-counters";
import { patchLabel } from "@/lib/patch";
import type { Role } from "@/lib/schema";

const rate = (r: CounterRow) => `${(r[1] / 100).toFixed(1)}%`;
const NOTE: Partial<Record<Role, string>> = {
  JUNGLE: "Jungler against jungler only. Invades, tempo and objectives are not measured.",
  BOT: "One champion against one, not the whole bot lane.", SUPPORT: "One champion against one, not the whole bot lane.",
};

export function OverviewCounters({ data, book, id, role, nameOf, onView }: {
  data: Data; book: MatchupBook; id: string; role: Role; nameOf: (id: string) => string; onView?: (id: string) => void;
}) {
  const [open, setOpen] = useState<string>();
  const base = useId();
  const name = nameOf(id);
  const mine = data.by[counterKey(id, role)];
  const rows = [...(mine?.strong ?? []), ...(mine?.weak ?? [])];
  const patches = [...new Set(rows.map((r) => data.sets[r[3]].patch))];
  const old = patches.filter((p) => isOlder(p, data.newest));

  const detail = (r: CounterRow, strong: boolean) => {
    const [enemy, , games, set, back] = r;
    const s = data.sets[set], them = nameOf(enemy);
    const read = matchupRead(book, strong ? id : enemy, strong ? enemy : id, role, nameOf);
    const url = data.urls[counterKey(back ? enemy : id, role)];
    return (
      <div className="la-detail" role="group" aria-label={`${name} into ${them}`}>
        <p><b>{name} wins {rate(r)} into {them}</b> <span className="la-rest">over <span className="tnum">{games.toLocaleString("en-US")}</span> ranked games as {roleName(role).toLowerCase()}.</span></p>
        {read.status === "read"
          ? <><p className="la-rest">Likely reasons, from the stored kits:</p><ul className="oc-why">{read.lines.map((l) => <li key={l.kind}>{l.text}</li>)}</ul></>
          : <p className="la-rest">{read.status === "none" ? NO_READ_TEXT : UNREAD_TEXT}</p>}
        {read.against.length > 0 && <p className="la-rest"><b>In {strong ? them : name}&apos;s favor:</b> {read.against.map((l) => l.text).join(" ")}</p>}
        <p className="xs muted">
          Patch <span className="tnum">{patchLabel(s.patch)}</span>{s.rank ? ` · ${s.rank}` : ""} · collected {shortDate(s.updated)}
          {isOlder(s.patch, data.newest) && <> · older than <span className="tnum">{patchLabel(data.newest!)}</span></>}
          {back ? ` · read from ${them}'s page, the same games from the other side` : ""}. {read.status === "read" && READ_DISCLAIMER}
        </p>
        <div className="la-actions">
          {onView && <button type="button" className="btn sm" onClick={() => onView(enemy)}>View {them}</button>}
          {url && <span className="xs la-source"><a href={url} target="_blank" rel="noopener noreferrer">DPM.LOL ↗</a></span>}
        </div>
      </div>
    );
  };
  const side = (label: string, list: CounterRow[], strong: boolean) => (
    <div className="oc-side" role="group" aria-label={`${name} is ${label.toLowerCase()}`}>
      <span className={`la-label ${strong ? "t-weak" : "t-strong"}`}>{label}</span>
      {list.length ? (
        <div className="la-chips">
          {list.map((r) => (
            <button key={r[0]} type="button" className="la-chip" aria-expanded={open === r[0]} aria-controls={`${base}-${r[0]}`}
              onClick={() => setOpen((o) => (o === r[0] ? undefined : r[0]))}>
              <ChampIcon id={r[0]} name={nameOf(r[0])} size="md" /><span>{nameOf(r[0])}</span> <span className="oc-rate tnum">{rate(r)}</span><span className="la-chevron" aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : <p className="xs muted oc-none">No opponent clears the bar this way.</p>}
      {list.map((r) => <Fold key={r[0]} id={`${base}-${r[0]}`} open={open === r[0]}>{detail(r, strong)}</Fold>)}
    </div>
  );

  return (
    <Section layer="counter" title="Counters" end={rows.length > 0 && <span className="xs faint tnum">{patches.map(patchLabel).join(", ")} ranked</span>} className="dw-counters">
      {rows.length ? (
        <>
          <p className="xs muted oc-sub">{name}&apos;s win rate into each opponent.{old.length > 0 && <> Data from <span className="tnum">{old.map(patchLabel).join(", ")}</span>, not the current <span className="tnum">{patchLabel(data.newest!)}</span>.</>}</p>
          {side("Strong against", mine.strong, true)}
          {side("Weak against", mine.weak, false)}
          {NOTE[role] && <p className="xs muted oc-foot">{NOTE[role]}</p>}
        </>
      ) : <p className="xs muted">{mine?.seen
        ? `None of the ${mine.seen} measured ${roleName(role).toLowerCase()} matchups shows a clear edge either way.`
        : `Not enough ranked games to name a ${roleName(role).toLowerCase()} counter for ${name}.`}</p>}
    </Section>
  );
}

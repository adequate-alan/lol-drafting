"use client";
// One quiet line under the board when both junglers are known (alan, 2027-01-01): how the two jungle types tend to meet,
// from the creator's guide, with the source moment. The badge says "By type" so it reads as a type tendency, not a verdict on the game. A tendency between types, never a counter and never the ranked
// figure (that stays in the Lane matchups line above). Display only: nothing here is read by a score or an order, and the
// enemy jungler may be a likely placement, which the line says.
import { JunglePairRead } from "@/components/drawer/JungleRead";
import { SIDE_LABEL, jungleMeeting, type JungleGuide } from "@/lib/jungle-guide";
import { Popover } from "./Popover";

export function JungleTypeLine({ guide, mine, theirs, names, unconfirmed }: { guide: JungleGuide; mine?: string; theirs?: string; names: Record<string, string>; unconfirmed?: boolean }) {
  if (!mine || !theirs || !guide.filed[mine] || !guide.filed[theirs]) return null;
  const n = (id: string) => names[id] ?? id;
  const m = jungleMeeting(guide, mine, theirs);
  const types = (ts: string[]) => (ts.length ? ts.map((t) => guide.types[t as keyof JungleGuide["types"]].label).join(" / ") : "not filed");
  const tone = m.lean === "me" ? "us" : m.lean === "them" ? "them" : m.lean === "depends" ? "" : "no-data";
  return (
    <div className="lane-reads jungle-type-line" role="group" aria-label="Jungle type read from the creator's guide">
      <span className="lane-reads-k">Jungle read</span>
      <Popover label={`Jungle type read: ${n(mine)} into ${n(theirs)}`} triggerClass={`lane-read ${tone}`} className="ce"
        trigger={<><span className="lane-read-v">By type: {types(m.mine!.types)} into {types(m.theirs!.types).toLowerCase()} · {SIDE_LABEL[m.lean]}</span>{m.example ? <span className="lane-cav faint"><span className="lane-cav-dot"> · </span>creator example inside</span> : null}{unconfirmed ? <span className="lane-cav likely faint"><span className="lane-cav-dot"> · </span>likely opponent</span> : null}</>}>
        {() => (
          <div className="ce-card">
            <header className="pop-head"><span className="pop-title guide">Jungle read</span><span>Type tendency: {SIDE_LABEL[m.lean].toLowerCase()}</span></header>
            <p className="pop-sub">{n(mine)} (yours) into {n(theirs)}, by jungle type. A tendency between types, not a whole-game result.{unconfirmed ? ` ${n(theirs)} was placed in the jungle automatically: the likely opponent, role not confirmed.` : ""}</p>
            <JunglePairRead guide={guide} me={mine} them={theirs} nameOf={n} meeting={m} />
            <footer className="pop-foot"><span>{guide.creator}&apos;s guide, apart from the ranked matchup above; never part of any score or order. Lane priority and team comps can outweigh it.</span></footer>
          </div>
        )}
      </Popover>
    </div>
  );
}

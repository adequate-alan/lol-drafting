"use client";
// The Jungle matchup read on a jungler's card (alan, 2027-01-01), leading the Counters section the way the lane videos do: the type the jungler is
// filed under (named in the video, or from the stored kit, said plainly), how that type plays, why and what it risks, and
// how it tends to meet each of the five types, every claim with its moment in the video. Types are tendencies, never
// counter picks; a jungler the kit can't place is shown as not filed. Chips open their detail in place, one per list.
// Attributed opinion and general reasoning, display only: apart from Synergy, Pro evidence and the ranked rows, never a score.
import { useId, useState } from "react";
import { Disclosure } from "@/components/Disclosure";
import { Fold } from "@/components/Fold";
import { Watch } from "@/components/drawer/LaneAdvice";
import { shortDate } from "@/lib/evidence";
import { ARCHETYPES, CHART_NOTE, INTERPRETED_NOTE, SIDE_LABEL, filedUnder, jungleMeeting, typeMeeting, type Archetype, type Filing, type JungleGuide, type JungleMeeting, type Side } from "@/lib/jungle-guide";

const BASIS = { named: "Named in the video", kit: "From the kit" } as const;
const TONE: Record<Side | "unfiled", string> = { me: "backs", them: "differs", depends: "", unsaid: "", unfiled: "" };
const list = (ids: string[], nameOf: (id: string) => string) => ids.map(nameOf).join(", ");

/** "Lee Sin is named aloud in the video as tempo ganker." Anyone else is "not named in the reviewed captions": the chart was not read. */
function filingLine(g: JungleGuide, f: Filing | undefined, name: string) {
  if (!f) return `${name} is not listed as a jungler here.`;
  if (!f.types.length) return `${name} is not filed: not named in the reviewed captions, and the stored kit settles no type.`;
  const types = f.types.map((t) => g.types[t].label.toLowerCase()).join(" and ");
  return f.basis === "named" ? `${name} is named aloud in the video as ${types}.` : `${name} is filed as ${types} from the stored kit, and is not named in the reviewed captions.`;
}

/** One pair of junglers read by type: shared by the ranked counter chips and the Draft Room. Never shows a win rate. */
export function JunglePairRead({ guide, me, them, nameOf, meeting = jungleMeeting(guide, me, them) }: { guide: JungleGuide; me: string; them: string; nameOf: (id: string) => string; meeting?: JungleMeeting }) {
  const m = meeting;
  return (
    <div className="oc-informed jr-pair" role="group" aria-label="Jungle type read">
      <span className="la-label">Jungle type read</span>
      {m.example && <p><b>{guide.creator}&apos;s example, about {m.example.scope}.</b> <span className="la-rest">{m.example.text}</span> <span className="xs la-source"><Watch credit={m.example.credit} /></span></p>}
      {m.reads.map((r) => (
        <p key={`${r.as}-${r.into}`}>
          <b>{guide.types[r.as].label} into {guide.types[r.into].label.toLowerCase()}: {SIDE_LABEL[r.side].toLowerCase()}.</b>{" "}
          <span className="la-rest">{r.text ?? "The reviewed captions don't say how these two types meet."}</span>
          {r.interpreted && <> <span className="xs muted jr-reading">{INTERPRETED_NOTE}</span></>}
          {r.credit && <> <span className="xs la-source"><Watch credit={r.credit} /></span></>}
        </p>
      ))}
      {m.mine?.types.length ? <p><b>How to play it:</b> <span className="la-rest">{guide.types[m.mine.types[0]].play.text}</span> <span className="xs la-source"><Watch credit={guide.types[m.mine.types[0]].play.credit} /></span></p> : null}
      <p className="xs muted">{filingLine(guide, m.mine, nameOf(me))} {filingLine(guide, m.theirs, nameOf(them))}</p>
      <p className="xs muted">{m.example ? `The creator names this pair as an example about ${m.example.scope}, not a full-game or pick prediction. ` : ""}{m.reads.length ? "A tendency between types, not a counter pick. " : ""}{m.example ? "The read never sees the win rate." : "Not a named matchup in the reviewed captions, and the read never sees the win rate."}{guide.chart === "not-inspected" ? ` ${CHART_NOTE}` : ""}</p>
    </div>
  );
}

export function JungleRead({ guide, id, nameOf }: { guide: JungleGuide; id: string; nameOf: (id: string) => string }) {
  const [open, setOpen] = useState<{ type?: string; into?: string }>({});
  const base = useId();
  const filing = guide.filed[id];
  if (!filing) return null;
  const name = nameOf(id);
  const control = (k: "type" | "into", key: string) => ({ type: "button" as const, "aria-expanded": open[k] === key, "aria-controls": `${base}-${k}-${key}`, onClick: () => setOpen((o) => ({ ...o, [k]: o[k] === key ? undefined : key })) });
  const chevron = <span className="la-chevron" aria-hidden="true" />;
  const examples = guide.examples.filter((e) => e.a === id || e.b === id);
  // All of this jungler's types into one type: one way only when every read that speaks agrees.
  const into = (them: Archetype) => {
    const reads = filing.types.map((as) => ({ as, ...typeMeeting(guide, as, them) }));
    const sides = new Set(reads.map((r) => r.side).filter((s) => s !== "unsaid"));
    return { reads, side: (!sides.size ? "unsaid" : sides.size === 1 ? [...sides][0] : "depends") as Side };
  };

  return (
    <div className="oc-group oc-video jr" role="group" aria-label="Jungle matchup read">
      <h4 className="oc-head">{guide.creator}&apos;s jungle matchup read</h4>
      <p className="xs muted oc-sub">Junglers sorted by what they are trying to do. Types are tendencies, not counters.</p>
      <div className="la-block">
        <span className="la-label">{name}&apos;s type</span>
        {filing.types.length ? (
          <>
            <div className="la-chips">
              {filing.types.map((t) => (
                <button key={t} {...control("type", t)} className="la-chip oc-chip plain">
                  <span className="oc-text"><span className="oc-name">{guide.types[t].label}</span><span className="oc-tag">{BASIS[filing.basis]}</span></span>{chevron}
                </button>
              ))}
            </div>
            {filing.types.map((t) => {
              const x = guide.types[t];
              return (
                <Fold key={t} id={`${base}-type-${t}`} open={open.type === t}>
                  <div className="la-detail" role="group" aria-label={x.label}>
                    <p><b>Goal:</b> {x.goal}</p>
                    <p><b>How to play it:</b> <span className="la-rest">{x.play.text}</span></p>
                    <p><b>Risk:</b> <span className="la-rest">{x.risk.text}</span></p>
                    {filing.note && <p className="la-rest">{filing.note}</p>}
                    <p className="xs muted">{filing.basis === "named"
                      ? <>{name} is named aloud in the video{filing.types.length > 1 ? " under both types" : ` as ${x.label.toLowerCase()}`}.</>
                      : <>{name} is not named in the reviewed captions. Filed from the stored kit values{filing.types.length > 1 ? ", which support two types" : ""}; the goal and risk are the video&apos;s for that type.</>}</p>
                    <div className="la-actions">
                      {filing.credit && <span className="xs la-source">{name}: <Watch credit={filing.credit} /></span>}
                      <span className="xs la-source">{x.label}: <Watch credit={x.credit} /></span>
                    </div>
                  </div>
                </Fold>
              );
            })}
          </>
        ) : <p className="xs muted">Not filed. {name} is not named in the reviewed captions, and the stored kit settles no single type. The five types and the advice below still apply.</p>}
      </div>

      {filing.types.length > 0 && (
        <div className="la-block">
          <span className="la-label">Into each type</span>
          <div className="la-chips">
            {ARCHETYPES.map((t) => {
              const r = into(t);
              return (
                <button key={t} {...control("into", t)} className="la-chip oc-chip plain">
                  <span className="oc-text"><span className="oc-name">{guide.types[t].plural}</span><span className={`oc-tag ${TONE[r.side]}`}>{SIDE_LABEL[r.side]}</span></span>{chevron}
                </button>
              );
            })}
          </div>
          {ARCHETYPES.map((t) => {
            const r = into(t), under = filedUnder(guide, t, id);
            return (
              <Fold key={t} id={`${base}-into-${t}`} open={open.into === t}>
                <div className="la-detail" role="group" aria-label={`${name} into ${guide.types[t].plural.toLowerCase()}`}>
                  {r.reads.map((x) => (
                    <p key={x.as}>
                      {filing.types.length > 1 && <b>As {guide.types[x.as].label.toLowerCase()}: </b>}
                      {x.text ?? `The reviewed captions don't say how ${guide.types[x.as].plural.toLowerCase()} and ${guide.types[t].plural.toLowerCase()} meet.`}
                      {x.interpreted && <> <span className="xs muted jr-reading">{INTERPRETED_NOTE}</span></>}
                      {x.credit && <> <span className="xs la-source"><Watch credit={x.credit} /></span></>}
                    </p>
                  ))}
                  <p className="la-rest"><b>What they want:</b> {guide.types[t].goal}</p>
                  {under.named.length > 0 && <p className="la-rest"><b>Named aloud in the video:</b> {list(under.named, nameOf)}.</p>}
                  {under.kit.length > 0 && <p className="la-rest"><b>From the kit, not named in the reviewed captions:</b> {list(under.kit, nameOf)}.</p>}
                  <p className="xs muted">About the type, not any one jungler. No champion here is named as a pick into {name} in the reviewed captions.</p>
                </div>
              </Fold>
            );
          })}
        </div>
      )}

      {examples.map((e) => (
        <div key={`${e.a}-${e.b}`} className="la-block">
          <span className="la-label">{guide.creator}&apos;s example: {nameOf(e.a)} and {nameOf(e.b)}</span>
          <p>{e.text} <span className="xs la-source"><Watch credit={e.credit} /></span></p>
        </div>
      ))}

      <Disclosure summary="What outweighs the jungle duel">
        {guide.core.map((c) => <p key={c.text} className="small">{c.text} <span className="xs la-source"><Watch credit={c.credit} /></span></p>)}
      </Disclosure>
      <p className="xs muted dw-tip-credit">{guide.creator}, {shortDate(guide.uploaded)} · <Watch credit={guide.intro} /> · Ranked data is kept apart, below.{guide.chart === "not-inspected" && <span className="dw-tip-open">{CHART_NOTE} Only junglers named aloud are marked as named.</span>}</p>
    </div>
  );
}

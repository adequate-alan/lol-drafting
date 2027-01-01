"use client";
// Counters on the Overview (alan, 2026-12-29), beside Synergy. The creator's named picks lead in both directions, each with
// this champion's ranked win rate and whether it backs the pick, is about even or differs; ranked rows no video names follow
// in their own group. A chip opens its reason in place; only "View <champion>" leaves the card's champion. The videos are
// attributed opinion and the rows are DPM.LOL data: neither changes the other, and nothing here is a score.
import { useId, useState } from "react";
import { ChampIcon } from "@/components/ChampIcon";
import { Disclosure } from "@/components/Disclosure";
import { Fold } from "@/components/Fold";
import { JunglePairRead, JungleRead } from "@/components/drawer/JungleRead";
import { Watch } from "@/components/drawer/LaneAdvice";
import { Section, roleName } from "@/components/drawer/parts";
import type { ChampionAdvice } from "@/lib/champion-tips";
import { shortDate } from "@/lib/evidence";
import type { JungleGuide } from "@/lib/jungle-guide";
import { matchupRead, NO_READ_TEXT, READ_DISCLAIMER, UNREAD_TEXT, type MatchupBook } from "@/lib/matchup-read";
import { counterKey, isOlder, type CounterRow, type OverviewCounters as Data } from "@/lib/overview-counters";
import { patchLabel } from "@/lib/patch";
import type { Role } from "@/lib/schema";
import { cardVideo, inferred, verdictOf, type NamedPick, type TypePick, type Verdict, type VideoCounters } from "@/lib/video-counters";
import { videoMatchup, type ReadPart } from "@/lib/video-matchup";

const rate = (r: CounterRow) => `${(r[1] / 100).toFixed(1)}%`;
const count = (r: CounterRow) => `${r[2].toLocaleString("en-US")} games`;
const NOTE: Partial<Record<Role, string>> = {
  JUNGLE: "Jungler against jungler only. Invades, tempo and objectives are not measured.",
  BOT: "One champion against one. Both lane partners can change it.", SUPPORT: "One champion against one. Both lane partners can change it.",
};
const VERDICT: Record<Verdict, string> = { backs: "Ranked agrees", even: "Ranked about even", differs: "Ranked differs", thin: "Too few ranked games", none: "No ranked data" };
const READS: Record<Exclude<Verdict, "none" | "thin">, string> = {
  backs: "That points the same way.",
  even: "That is close to even, so it neither backs nor rules out the pick.",
  differs: "That points the other way. Whole games also count teamfights and scaling, so weigh the reason above for the lane.",
};

const CAP = 6; // named picks shown per side before "more": Vayne is named into about twenty top laners

type List = "vs" | "vw" | "vsm" | "vwm" | "rs" | "rw"; // video, its "more" list, or ranked; strong or weak

export function OverviewCounters({ data, video, tips, book, jungle, id, role, nameOf, onView }: {
  data: Data; video: VideoCounters; tips: Record<string, ChampionAdvice>; book: MatchupBook; id: string; role: Role; nameOf: (id: string) => string; onView?: (id: string) => void;
  jungle?: JungleGuide; // the jungle type guide: a ranked jungle chip reads its pair by type, apart from the figure
}) {
  const byType = role === "JUNGLE" ? jungle : undefined;
  // One reason open per list. Each list's panels sit under all of its chips, so opening one never closes anything above the
  // control that was pressed: it stays where the finger is.
  const [open, setOpen] = useState<Partial<Record<List, string>>>({});
  const [more, setMore] = useState<{ vs?: boolean; vw?: boolean }>({});
  const base = useId();
  const name = nameOf(id);
  const mine = data.by[counterKey(id, role)];
  const card = cardVideo(video, id, role);
  const pairRow = (other: string): CounterRow | undefined => data.pairs[`${id}|${role}|${other}`];
  const ranked = [...(mine?.strong ?? []), ...(mine?.weak ?? [])];
  const rows = [...ranked, ...[...card.strong.map((p) => p.into), ...card.weak.map((p) => p.pick)].map(pairRow).filter((r): r is CounterRow => !!r)];
  const patches = [...new Set(rows.map((r) => data.sets[r[3]].patch))];
  const old = patches.filter((p) => isOlder(p, data.newest));

  const toggle = (list: List, key: string) => setOpen((o) => ({ ...o, [list]: o[list] === key ? undefined : key }));
  const panel = (key: string) => `${base}-${key}`;
  const control = (list: List, key: string, id = key) => ({ type: "button" as const, "aria-expanded": open[list] === key, "aria-controls": panel(id), onClick: () => toggle(list, key) });
  const chevron = <span className="la-chevron" aria-hidden="true" />;

  const source = (r: CounterRow, them: string) => {
    const s = data.sets[r[3]];
    return <>Patch <span className="tnum">{patchLabel(s.patch)}</span>{s.rank ? ` · ${s.rank}` : ""} · collected {shortDate(s.updated)}
      {isOlder(s.patch, data.newest) && <> · older than <span className="tnum">{patchLabel(data.newest!)}</span></>}
      {r[4] ? ` · read from ${them}'s page, the same games from the other side` : ""}.</>;
  };
  const measured = (r: CounterRow, them: string) => <><b>{name} wins {rate(r)} into {them}</b> <span className="la-rest">over <span className="tnum">{r[2].toLocaleString("en-US")}</span> ranked games as {roleName(role).toLowerCase()}.</span></>;
  const actions = (other: string, r: CounterRow | undefined, watch?: NamedPick["credit"]) => {
    const url = r && data.urls[counterKey(r[4] ? other : id, role)];
    return (
      <div className="la-actions">
        {onView && <button type="button" className="btn sm" onClick={() => onView(other)}>View {nameOf(other)}</button>}
        {watch && <span className="xs la-source"><Watch credit={watch} /></span>}
        {url && <span className="xs la-source"><a href={url} target="_blank" rel="noopener noreferrer">DPM.LOL ↗</a></span>}
      </div>
    );
  };

  // ---------- Named by a video ----------
  // The tag goes with the number beside it: this card's own page. The opponent's page can sit a few tenths away from it.
  const verdictHere = (p: NamedPick): Verdict => {
    if (p.pick === id) return p.verdict;
    const r = pairRow(p.pick);
    return verdictOf(r && [r[0], 10000 - r[1], r[2], r[3], r[4]]);
  };
  const namedChip = (p: NamedPick, list: List) => {
    const other = p.pick === id ? p.into : p.pick, r = pairRow(other), key = `v-${other}`, verdict = verdictHere(p);
    return (
      <button key={key} {...control(list, key, `${list}-${key}`)} className="la-chip oc-chip">
        <ChampIcon id={other} name={nameOf(other)} size="md" />
        <span className="oc-text"><span className="oc-top"><span className="oc-name">{nameOf(other)}</span>{r && verdict !== "thin" && <> <span className="oc-rate tnum">{rate(r)}</span></>}</span>
          <span className={`oc-tag ${verdict}`}>{p.phase ? `${p.phase} · ` : ""}{VERDICT[verdict]}</span></span>{chevron}
      </button>
    );
  };
  const namedDetail = (p: NamedPick) => {
    const other = p.pick === id ? p.into : p.pick, them = nameOf(other), r = pairRow(other), verdict = verdictHere(p);
    return (
      <div className="la-detail" role="group" aria-label={`${nameOf(p.pick)} into ${nameOf(p.into)}`}>
        <p><b>{nameOf(p.pick)} into {nameOf(p.into)}.</b> {p.why}</p>
        <p className="la-rest"><b>Keep in mind:</b> {p.when}</p>
        {p.phase && <p className="la-rest"><b>When it holds:</b> {p.phase.toLowerCase()}.</p>}
        {p.example && <p className="la-rest">The video uses this pair as an example. It does not recommend the pick.</p>}
        {p.matched && <p className="xs muted">{p.matched}</p>}
        {r ? (
          <div className="oc-ranked">
            <p>{measured(r, them)} <span className="la-rest">{verdict === "thin" ? "Too few to read either way." : READS[verdict as "backs"]}</span></p>
            <p className="xs muted">{source(r, them)}</p>
          </div>
        ) : <p className="xs muted oc-ranked">No ranked record of this pair is stored, so the pick rests on the video alone.</p>}
        {actions(other, r, p.credit)}
      </div>
    );
  };
  const typeChip = (t: TypePick, side: List) => (
    <button key={t.key} {...control(side, `${side}-${t.key}`)} className="la-chip oc-chip plain">
      <span className="oc-text"><span className="oc-name">{t.label}</span><span className="oc-tag">{t.kind === "lane" ? (t.both ? "Lane type · either way" : "Lane type") : "Support style"}</span></span>{chevron}
    </button>
  );
  const typeDetail = (t: TypePick) => (
    <div className="la-detail" role="group" aria-label={t.label}>
      <p><b>{t.label}.</b> {t.why}</p>
      {t.examples.length > 0 && <p className="la-rest">{t.kind === "lane" ? "Filed there by the video" : "Called that in the video"}: {t.examples.map(nameOf).join(", ")}.</p>}
      <p className="xs muted">{t.kind === "lane" ? "About the lane only, and the video says there are exceptions. No champion is named here." : "A style, not a named champion."}</p>
      <div className="la-actions"><span className="xs la-source"><Watch credit={t.credit} /></span></div>
    </div>
  );
  const videoSide = (label: string, picks: NamedPick[], types: TypePick[], strong: boolean) => {
    const side = strong ? "vs" as const : "vw" as const;
    // A long list keeps the video's order for picks into this champion; its own picks, gathered from many chapters, go by ranked rate.
    const rateOf = (p: NamedPick) => (verdictHere(p) === "thin" ? 0 : pairRow(p.into)?.[1] ?? 0);
    const list = strong && picks.length > CAP ? [...picks].sort((a, b) => rateOf(b) - rateOf(a)) : picks;
    const first = list.slice(0, CAP), rest = list.slice(CAP), restDiffer = rest.filter((p) => verdictHere(p) === "differs").length;
    const details = (l: NamedPick[], at: List) => l.map((p) => { const k = `v-${p.pick === id ? p.into : p.pick}`; return <Fold key={k} id={panel(`${at}-${k}`)} open={open[at] === k}>{namedDetail(p)}</Fold>; });
    return (
      <div className="oc-side" role="group" aria-label={`${name} is ${label.toLowerCase()}, from the video`}>
        <span className={`la-label ${strong ? "t-weak" : "t-strong"}`}>{label}</span>
        {picks.length + types.length > 0 && <div className="la-chips">{first.map((p) => namedChip(p, side))}{types.map((t) => typeChip(t, side))}</div>}
        {details(first, side)}
        {types.map((t) => <Fold key={t.key} id={panel(`${side}-${t.key}`)} open={open[side] === `${side}-${t.key}`}>{typeDetail(t)}</Fold>)}
        {rest.length > 0 && (
          <>
            <button type="button" className="oc-more" aria-expanded={!!more[side]} aria-controls={panel(`more-${side}`)} onClick={() => setMore((m) => ({ ...m, [side]: !m[side] }))}>
              <span className="tnum">{rest.length}</span> more named{restDiffer > 0 && <>, ranked differs on <span className="tnum">{restDiffer}</span></>}<span className="la-chevron" aria-hidden="true" />
            </button>
            <Fold id={panel(`more-${side}`)} open={!!more[side]}><div className="la-chips">{rest.map((p) => namedChip(p, `${side}m`))}</div>{details(rest, `${side}m`)}</Fold>
          </>
        )}
        {!strong && card.offRole.length > 0 && <p className="xs muted oc-none">Also named, but not {role === "TOP" ? "top laners" : `listed as ${roleName(role).toLowerCase()}`} on this site: {card.offRole.join(", ")}.</p>}
        {!strong && card.none && <p className="oc-none-named">{card.none.text} <span className="xs la-source"><Watch credit={card.none.credit} /></span></p>}
        {strong && !picks.length && !types.length && <p className="xs muted oc-none">The videos name {name} into no one here.</p>}
      </div>
    );
  };

  // ---------- Ranked rows no video names ----------
  // Why it goes this way and how to play it, put together from each champion's own chapter. No chapter: the ability-text
  // advice, under its own heading. Never worded as the video picking this pair.
  const informed = (enemy: string, strong: boolean) => {
    const m = videoMatchup(tips, id, enemy, role, strong), them = nameOf(enemy);
    const part = (label: string, p: ReadPart | undefined) => p && <p><b>{label}{m.video && !p.credit ? " (from the ability text)" : ""}:</b> <span className="la-rest">{p.text}</span></p>;
    const guide = (r: Role) => (r === "SUPPORT" ? "support" : `${roleName(r).toLowerCase()} lane`);
    return (
      <div className="oc-informed" role="group" aria-label={m.video ? "Video-informed matchup read" : "Kit-based read"}>
        <span className="la-label">{m.video ? "Video-informed matchup read" : "Kit-based read"}</span>
        {part(`Why, from ${strong ? name : them}'s side`, m.why)}
        {part("How to play it", m.how)}
        {part(strong ? "Watch for" : `Advice others get against ${name}`, m.watch)}
        <p className="xs muted">{m.video
          ? <>Put together from {m.sources.length > 1 ? "each champion's own chapter" : `the chapter on ${nameOf(m.sources[0].champion)}`}. No video names this pair.</>
          : <>No video covers {role === "JUNGLE" ? "junglers" : `${name} or ${them} as ${roleName(role).toLowerCase()}`}, so this is not video advice.</>}</p>
        {m.sources.length > 0 && (
          <ul className="oc-sources">
            {m.sources.map((s) => (
              <li key={s.champion} className="xs la-source">
                <a href={s.credit.href} target="_blank" rel="noopener noreferrer" title={s.credit.title}>{s.credit.creator} on {nameOf(s.champion)}, <span className="tnum">{s.credit.time}</span> ↗</a>
                {s.from && <span className="muted"> {guide(s.from)} guide, kit points only</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };
  const detail = (r: CounterRow, strong: boolean) => {
    const enemy = r[0], them = nameOf(enemy);
    const read = matchupRead(book, strong ? id : enemy, strong ? enemy : id, role, nameOf);
    const lean = inferred(video, id, enemy, role);
    const plan = videoMatchup(tips, id, enemy, role, strong);
    const kits = (
      <>
        {read.status === "read"
          ? <><p className="la-rest">Likely reasons, from the stored kits:</p><ul className="oc-why">{read.lines.map((l) => <li key={l.kind}>{l.text}</li>)}</ul></>
          : <p className="la-rest">{read.status === "none" ? NO_READ_TEXT : UNREAD_TEXT}</p>}
        {read.against.length > 0 && <p className="la-rest"><b>In {strong ? them : name}&apos;s favor:</b> {read.against.map((l) => l.text).join(" ")}</p>}
        {read.status === "read" && <p className="xs muted">{READ_DISCLAIMER}</p>}
      </>
    );
    const fits = lean && (lean.side === 1) === strong;
    return (
      <div className="la-detail" role="group" aria-label={`${name} into ${them}`}>
        {lean && (
          <p><b>{lean.kind === "lane" ? "In lane" : "By style"}, the video favors {lean.side === 1 ? name : them}</b> <span className="la-rest">({lean.text}). It does not name this pair. {fits
            ? "The ranked games point the same way."
            : <>The ranked games point the other way over whole games, and the video says scaling after lane can do that. <span className="xs la-source"><Watch credit={video.lane.wholeGame} /></span></>}</span></p>
        )}
        <p>{measured(r, them)}</p>
        {byType ? <JunglePairRead guide={byType} me={id} them={enemy} nameOf={nameOf} /> : informed(enemy, strong)}
        {plan.video || byType ? <Disclosure summary="What the stored kits add">{kits}</Disclosure> : kits}
        <p className="xs muted">{source(r, them)}</p>
        {actions(enemy, r, lean?.credit)}
      </div>
    );
  };
  const rankedSide = (label: string, list: CounterRow[], strong: boolean) => (
    <div className="oc-side" role="group" aria-label={`${name} is ${label.toLowerCase()}, ranked games only`}>
      <span className="la-label">{label}</span>
      {list.length ? (
        <div className="la-chips">
          {list.map((r) => {
            const lean = inferred(video, id, r[0], role);
            return (
              <button key={r[0]} {...control(strong ? "rs" : "rw", `r-${r[0]}`)} className="la-chip oc-chip">
                <ChampIcon id={r[0]} name={nameOf(r[0])} size="md" />
                <span className="oc-text"><span className="oc-top"><span className="oc-name">{nameOf(r[0])}</span> <span className="oc-rate tnum">{rate(r)}</span></span>
                  <span className="oc-tag">{!lean ? count(r) : (lean.side === 1) === strong ? `${lean.kind === "lane" ? "Lane type" : "Style"} agrees` : `${lean.kind === "lane" ? "Lane type" : "Style"} favors ${lean.side === 1 ? name : nameOf(r[0])}`}</span></span>{chevron}
              </button>
            );
          })}
        </div>
      ) : <p className="xs muted oc-none">No {card.covered ? "other " : ""}opponent clears the bar this way.</p>}
      {list.map((r) => <Fold key={r[0]} id={panel(`r-${r[0]}`)} open={open[strong ? "rs" : "rw"] === `r-${r[0]}`}>{detail(r, strong)}</Fold>)}
    </div>
  );

  return (
    <Section layer="counter" title="Counters" end={rows.length > 0 && <span className="xs faint tnum">{patches.map(patchLabel).join(", ")} ranked</span>} className="dw-counters">
      {card.covered && (
        <div className="oc-group oc-video">
          <h4 className="oc-head">{card.creator}&apos;s read</h4>
          <p className="xs muted oc-sub">Matchups the videos name come first. The number is {name}&apos;s ranked win rate over whole games.</p>
          {videoSide("Strong against", card.strong, card.strongTypes, true)}
          {videoSide("Weak against", card.weak, card.weakTypes, false)}
        </div>
      )}
      {/* Junglers (alan, 2027-01-01): the creator's type read leads, as the lane videos do; the ranked rows stay their own group below. */}
      {byType && <JungleRead guide={byType} id={id} nameOf={nameOf} />}
      <div className="oc-group oc-data">
        {/* `covered` means a named pick, style or lane type, not that a chapter exists: Twitch support has no named pick, and his chips still cite his bot lane chapter. */}
        <h4 className="oc-head">{card.covered ? "Ranked data only" : "Ranked data"}</h4>
        {ranked.length ? (
          <>
            <p className="xs muted oc-sub">{card.covered ? "The videos don't name these." : byType ? "The guide above teaches types, not counter picks. None of these is a named matchup in the reviewed captions." : `No video names a counter pick or lane type for ${name} as ${roleName(role).toLowerCase()}.`} {name}&apos;s win rate into each opponent.{old.length > 0 && <> Data from <span className="tnum">{old.map(patchLabel).join(", ")}</span>, not the current <span className="tnum">{patchLabel(data.newest!)}</span>.</>}</p>
            {rankedSide("Strong against", mine.strong, true)}
            {rankedSide("Weak against", mine.weak, false)}
          </>
        ) : <p className="xs muted oc-sub">{mine?.seen
          ? card.covered ? "No other measured matchup shows a clear edge either way." : `None of the ${mine.seen} measured ${roleName(role).toLowerCase()} matchups shows a clear edge either way.`
          : `Not enough ranked games to name a ${roleName(role).toLowerCase()} counter for ${name}.`}</p>}
        {NOTE[role] && rows.length > 0 && <p className="xs muted oc-foot">{NOTE[role]}</p>}
      </div>
    </Section>
  );
}

"use client";
// Duo plan on the Bot and Support reports (alan, 2026-12-29: the creator's duo guide "in Synergies"). Names the open duo's
// type from two questions, says what to do early and what to avoid, and compares it with the enemy duo once all four
// champions are known. The partner chips are alan's saved pairings, read only: nothing here scores, orders or saves a pair.
// Everything opens in place; no champion, route or draft changes. Rules: lib/duo-types.ts.
import { useId, useMemo, useState } from "react";
import { ChampIcon } from "./ChampIcon";
import { Fold } from "./Fold";
import { Select } from "./Select";
import { DUO_TYPES, duoMeeting, duoPair, duoRead, type DuoGuide, type DuoRead, type DuoType, type EdgeSide, type Moment } from "@/lib/duo-types";
import { SAVED_LABEL, savedLink } from "@/lib/pairings";
import type { BotPairing, Champion } from "@/lib/schema";

type Slot = "BOT" | "SUPPORT";
const EDGE: Record<EdgeSide, string> = { us: "You", them: "Them", close: "Close", unsaid: "Not said" };

export function DuoPlan({ guide, id, role, champions, botPairings, names, partner, onPartner }: {
  guide: DuoGuide; id: string; role: Slot; champions: Champion[]; botPairings: BotPairing[]; names: Record<string, string>;
  partner?: string; onPartner: (id: string) => void;
}) {
  const base = useId();
  const nm = (x: string) => names[x] ?? x;
  const other: Slot = role === "BOT" ? "SUPPORT" : "BOT";
  const [vs, setVs] = useState(false); // the enemy comparison, apart from the types: closing it would move the chips below
  const [open, setOpen] = useState<DuoType>();
  const [chosen, setChosen] = useState(partner); // answers the tap at once; the URL follows, for links and the Partners tab
  const choose = (p: string) => { setChosen(p); onPartner(p); };
  const [foe, setFoe] = useState<Record<Slot, string>>({ BOT: "", SUPPORT: "" });
  const list = useMemo(() => {
    const of = (r: Slot) => champions.filter((c) => !c.rosterOnly && c.roles.includes(r)).map((c) => ({ value: c.id, label: c.name })).sort((a, b) => a.label.localeCompare(b.label));
    return { BOT: of("BOT"), SUPPORT: of("SUPPORT") };
  }, [champions]);
  const saved = useMemo(() => {
    if (role === "BOT") { const r = botPairings.find((b) => b.champion === id); return r ? [...r.clashDefault, ...r.alternatives] : []; }
    return [...botPairings.filter((b) => b.clashDefault.includes(id)), ...botPairings.filter((b) => b.alternatives.includes(id))].map((b) => b.champion);
  }, [botPairings, id, role]);
  const mate = chosen && list[other].some((c) => c.value === chosen) ? chosen : saved[0];
  const [adc, sup] = role === "BOT" ? [id, mate] : [mate, id];
  const read = duoRead(guide, adc, sup);
  const link = adc && sup ? savedLink(adc, sup, botPairings) : undefined;
  const pair = adc && sup ? duoPair(guide, adc, sup) : undefined;
  const enemy = duoRead(guide, foe.BOT, foe.SUPPORT);
  const chips = mate && !saved.slice(0, 5).includes(mate) ? [mate, ...saved.slice(0, 4)] : saved.slice(0, 5);

  const watch = (m: Moment) => <a href={m.href} target="_blank" rel="noopener noreferrer" title={guide.title}>Watch at <span className="tnum">{m.time}</span> ↗</a>;
  const label = (t: DuoType[]) => t.map((x) => guide.types[x].label).join(" or ");
  const plan = (t: DuoType) => (
    <>
      <p>{guide.types[t].goal}</p>
      <p><span className="la-label t-weak">Early</span>{guide.types[t].early.text}</p>
      <p><span className="la-label t-strong">Avoid</span>{guide.types[t].avoid.text}</p>
      <p className="xs la-source">{watch(guide.types[t].at)}</p>
    </>
  );
  /** The two answers. An unfiled champion says so instead of getting a guess. */
  const answers = (r: DuoRead, a: string | undefined, s: string | undefined) => (
    <dl className="dp-answers">
      {s && <div><dt>Can {nm(s)} start a fight?</dt><dd>{!r.support ? "Not filed yet." : <><b>{r.support.starts === "yes" ? "Yes" : r.support.starts === "no" ? "Not alone" : "It depends"}</b> · {r.support.kind.toLowerCase()}{r.support.why ? `. ${r.support.why}` : ""}</>}</dd></div>}
      {a && <div><dt>When does {nm(a)} want to fight?</dt><dd>{!r.adc ? "Not filed yet." : <><b>{r.adc.when === "now" ? "Early" : "Later"}</b> · {r.adc.label.toLowerCase()}{r.adc.also && r.adc.also.when !== r.adc.when ? `. Can also play as ${r.adc.also.label.toLowerCase()}, which wants to fight ${r.adc.also.when === "now" ? "early" : "later"}` : ""}</>}</dd></div>}
    </dl>
  );
  const control = (key: DuoType) => ({ type: "button" as const, "aria-expanded": open === key, "aria-controls": `${base}-${key}`, onClick: () => setOpen((o) => (o === key ? undefined : key)) });
  const chevron = <span className="la-chevron" aria-hidden="true" />;
  const byKit = read.adc && read.support && (!read.adc.video || !read.support.video);

  return (
    <section className="scout-sec layer guide duo-plan" aria-label="Duo plan">
      <h3 className="scout-title"><span className="ldot" />Duo plan<span className="end">{guide.creator}&apos;s read</span></h3>
      <div className="dp-pick" role="group" aria-label={`${nm(id)}'s ${other === "BOT" ? "bot laner" : "support"}`}>
        {chips.map((c) => (
          <button key={c} type="button" className="la-chip dp-mate" aria-pressed={c === mate} onClick={() => choose(c)}>
            <ChampIcon id={c} name={nm(c)} size="md" />{nm(c)}
          </button>
        ))}
        <Select label={`Another ${other === "BOT" ? "bot laner" : "support"}`} value={mate && !chips.includes(mate) ? mate : ""} onChange={(v) => v && choose(v)}
          options={[{ value: "", label: other === "BOT" ? "Other bot laner" : "Other support" }, ...list[other].filter((c) => !chips.includes(c.value))]} />
      </div>

      {adc && sup ? (
        <div className="dp-read" aria-live="polite">
          <p className="dp-type"><b>{read.types.length ? label(read.types) : "Not filed"}</b> <span className="muted">{nm(adc)} + {nm(sup)} · {link ? SAVED_LABEL[link.kind].toLowerCase() : "not a saved pairing"}</span></p>
          {answers(read, adc, sup)}
          {read.types.length === 2 && <p className="xs muted">The type turns on whether {nm(sup)} can start the fight in this lane. Both plans:</p>}
          {read.types.map((t) => <div key={t} className="dp-plan">{read.types.length === 2 && <h4 className="oc-head">{guide.types[t].label}</h4>}{plan(t)}</div>)}
          {pair && <p className="dp-pair"><b>This pair is an exception.</b> {pair.text} <span className="xs la-source">{watch(pair.at)}</span></p>}
          {!read.types.length && <p className="small muted">One of these champions has no type yet, so no plan is given.</p>}
        </div>
      ) : <p className="small muted">Choose a {other === "BOT" ? "bot laner" : "support"} to see the plan.</p>}

      <div className="dp-more">
        <button type="button" aria-expanded={vs} aria-controls={`${base}-enemy`} onClick={() => setVs((v) => !v)} className="la-chip plain">Compare with the enemy duo{chevron}</button>
        <Fold id={`${base}-enemy`} open={vs}>
          <div className="la-detail">
            <div className="dp-pick">
              {(["BOT", "SUPPORT"] as const).map((s) => <Select key={s} label={s === "BOT" ? "Enemy bot laner" : "Enemy support"} value={foe[s]} onChange={(v) => setFoe((f) => ({ ...f, [s]: v }))}
                options={[{ value: "", label: s === "BOT" ? "Enemy bot laner" : "Enemy support" }, ...list[s]]} />)}
            </div>
            <div aria-live="polite" className="dp-meet">
              {(foe.BOT || foe.SUPPORT) && answers(enemy, foe.BOT || undefined, foe.SUPPORT || undefined)}
              {!foe.BOT || !foe.SUPPORT || !adc || !sup ? <p className="xs muted">The comparison needs all four bot laners.</p>
                : !enemy.types.length || !read.types.length ? <p className="xs muted">One of the four has no type yet, so there is nothing to compare.</p>
                : read.types.flatMap((us) => enemy.types.map((them) => {
                  const m = duoMeeting(guide, us, them);
                  return (
                    <div key={`${us}-${them}`} className="dp-match">
                      <p><b>{guide.types[us].label}</b> into <b>{guide.types[them].label.toLowerCase()}</b></p>
                      {!m ? <p className="small muted">Both duos want the same thing, and the video gives neither side an edge. It comes down to the four players.</p> : (
                        <>
                          <dl className="dp-edges">
                            <div><dt>Lane</dt><dd><b>{EDGE[m.lane.side]}</b> {m.lane.text} <span className="xs la-source">{watch(m.lane.at)}</span></dd></div>
                            <div><dt>Game</dt><dd><b>{EDGE[m.game.side]}</b> {m.game.text} <span className="xs la-source">{watch(m.game.at)}</span></dd></div>
                          </dl>
                          {m.plan && <p><b>Your job:</b> {m.plan.text}</p>}
                        </>
                      )}
                    </div>
                  );
                }))}
            </div>
          </div>
        </Fold>
        <span className="la-label dp-all">The five types</span>
        <div className="la-chips">
          {DUO_TYPES.map((t) => <button key={t} {...control(t)} className="la-chip plain">{guide.types[t].label}{read.types.includes(t) && <span className="oc-tag">this duo</span>}{chevron}</button>)}
        </div>
        {DUO_TYPES.map((t) => (
          <Fold key={t} id={`${base}-${t}`} open={open === t}>
            <div className="la-detail" role="group" aria-label={guide.types[t].label}>
              {plan(t)}
              <p className="la-rest">Such as {guide.types[t].examples.map(([a, s]) => `${nm(a)} + ${nm(s)}`).join(", ")}.</p>
            </div>
          </Fold>
        ))}
      </div>
      <p className="xs muted dp-foot">A tendency, not a rule: the types were close to each other, and the lane winner often wasn&apos;t the game winner. From {guide.creator}&apos;s own look at high-ranked games, with no patch or date given. <span className="la-source">{watch(guide.asked.tendency)}</span>
        {byKit && <> {[read.adc && !read.adc.video && nm(adc!), read.support && !read.support.video && nm(sup!)].filter(Boolean).join(" and ")} filed from the kit, not by the video.</>}</p>
    </section>
  );
}

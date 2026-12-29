"use client";
// Lane advice for the open champion in the open role (alan, 2026-12-07 and 2026-12-29): how to play against it (the ability
// to track as a tile with Riot's icon, the window, one trick), the champions a creator names into it as chips, and, for a
// bot laner, how to play it. Tiles and chips open their detail in place; only "View <champion>" leaves the card's champion.
// Tips from a video are paraphrased and credited with the moment. Attributed opinion and general reasoning, display only:
// its own block, never part of Synergy, Pro evidence or the measured Counters, and never read by a score.
import { useId, useState } from "react";
import { Icon } from "@/components/BuildParts";
import { ChampIcon } from "@/components/ChampIcon";
import { Disclosure } from "@/components/Disclosure";
import { Fold } from "@/components/Fold";
import { Section, roleName } from "@/components/drawer/parts";
import { shortDate } from "@/lib/evidence";
import type { CardTip, CreatorPick, CreatorPicks, Credit, PlayTip, RoleAdvice } from "@/lib/champion-tips";

const Watch = ({ credit }: { credit: Credit }) => (
  <a href={credit.href} target="_blank" rel="noopener noreferrer" title={`${credit.title}${credit.uploaded ? ` (${shortDate(credit.uploaded)})` : ""}`}>Watch at <span className="tnum">{credit.time}</span> ↗</a>
);

/** The first sentence carries the advice; the rest is quieter. */
function Lead({ text }: { text: string }) {
  const cut = text.search(/[.!?] (?=[A-Z])/) + 1;
  return cut > 0 ? <p><b>{text.slice(0, cut)}</b> <span className="la-rest">{text.slice(cut + 1)}</span></p> : <p><b>{text}</b></p>;
}

/** The ability to track: Riot's icon, its key and its name; pressing it explains it underneath. */
function Ability({ tip }: { tip: CardTip }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { spell } = tip;
  return (
    <div className="la-watch">
      <span className="la-label t-strong">Watch for</span>
      <button type="button" className="la-ability" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <Icon src={spell.icon} label={spell.key} tip="" size="lg" named />
        <span className="la-ability-text">
          <span className="la-ability-name"><kbd className="la-key">{spell.key === "P" ? "Passive" : spell.key}</kbd> <b>{spell.name}</b></span>
          <span className="la-cue">{spell.cue}</span>
        </span>
        <span className="la-chevron" aria-hidden="true" />
      </button>
      <Fold id={id} open={open}>
        <div className="la-detail">
          <p>{tip.strength}</p>
          {spell.forms && (
            <ul className="la-forms" aria-label={`What ${spell.name} can become`}>
              {spell.forms.map((f) => <li key={f.keys}><kbd className="la-key">{f.keys}</kbd> <span><b>{f.name}</b>: {f.does}</span></li>)}
            </ul>
          )}
        </div>
      </Fold>
    </div>
  );
}

/** Champions (or, for a bot laner, lane types) a creator puts ahead of this one. One reason open at a time, under the chips. */
function Picks({ data, name, nameOf, onView }: { data: CreatorPicks; name: string; nameOf: (id: string) => string; onView?: (id: string) => void }) {
  const [open, setOpen] = useState<string>();
  const base = useId();
  const key = (p: CreatorPick) => p.id ?? p.type!;
  const label = (p: CreatorPick) => (p.id ? nameOf(p.id) : p.type!);
  return (
    <div className="la-picks">
      <h4 className="la-picks-head">{data.creator}&apos;s picks into {name}</h4>
      <p className="xs muted la-picks-sub">Suggestions from the video and the ranked games behind it, not our measured counters.</p>
      {data.picks.length > 0 && (
        <>
          <div className="la-chips">
            {data.picks.map((p, i) => (
              <button key={key(p)} type="button" className={`la-chip ${p.id ? "" : "plain"}`.trim()} aria-expanded={open === key(p)} aria-controls={`${base}-${i}`}
                onClick={() => setOpen((o) => (o === key(p) ? undefined : key(p)))}>
                {p.id && <ChampIcon id={p.id} name={nameOf(p.id)} size="md" />}<span>{label(p)}</span><span className="la-chevron" aria-hidden="true" />
              </button>
            ))}
          </div>
          {data.picks.map((p, i) => (
            <Fold key={key(p)} id={`${base}-${i}`} open={open === key(p)}>
              <div className="la-detail" role="group" aria-label={`Why ${label(p)}`}>
                <p><b>{label(p)}.</b> {p.why}</p>
                {p.when && <p className="la-rest"><b>Keep in mind:</b> {p.when}</p>}
                {!!p.examples?.length && <p className="la-rest">In the video: {p.examples.map(nameOf).join(", ")}.</p>}
                {p.matched && <p className="xs muted">{p.matched}</p>}
                <div className="la-actions">
                  {p.id && onView && <button type="button" className="btn sm" onClick={() => onView(p.id!)}>View {nameOf(p.id)}</button>}
                  <span className="xs la-source"><Watch credit={p.credit} /></span>
                </div>
              </div>
            </Fold>
          ))}
        </>
      )}
      {data.none && <p className="la-none">{data.none.text} <span className="xs la-source"><Watch credit={data.none.credit} /></span></p>}
    </div>
  );
}

function Playing({ playing, name }: { playing: PlayTip; name: string }) {
  const [open, setOpen] = useState<string>();
  const base = useId();
  return (
    <div className="dw-lane">
      <h3 className="dw-lane-head">Playing {name}</h3>
      <div className="la-block">
        <span className="la-label">Lane type</span>
        <div className="la-chips">
          {playing.types.map((t, i) => t.read ? (
            <button key={t.label} type="button" className="la-chip plain" aria-expanded={open === t.label} aria-controls={`${base}-${i}`}
              onClick={() => setOpen((o) => (o === t.label ? undefined : t.label))}>{t.label}<span className="la-chevron" aria-hidden="true" /></button>
          ) : <span key={t.label} className="la-tag">{t.label}</span>)}
        </div>
        {playing.types.map((t, i) => t.read && (
          <Fold key={t.label} id={`${base}-${i}`} open={open === t.label}>
            <div className="la-detail"><p>{t.read}</p>{t.credit && <div className="la-actions"><span className="xs la-source">{t.credit.creator} · <Watch credit={t.credit} /></span></div>}</div>
          </Fold>
        ))}
      </div>
      <div className="la-block"><span className="la-label">Wins by</span><p><b>{playing.win}</b></p></div>
      <div className="la-block">
        <span className="la-label">Support style</span>
        <div className="la-tags">{playing.supports.map((s) => <span key={s} className="la-tag">{s}</span>)}</div>
        <p className="la-rest">{playing.why}</p>
      </div>
      <Disclosure summary="When this changes"><p className="small">{playing.changes}</p></Disclosure>
      {playing.credit && <p className="xs muted dw-tip-credit">Lane type from {playing.credit.creator} · <Watch credit={playing.credit} /></p>}
    </div>
  );
}

export function LaneAdvice({ advice, name, nameOf = (id) => id, onView }: { advice?: RoleAdvice; name: string; nameOf?: (id: string) => string; onView?: (id: string) => void }) {
  if (!advice) return null;
  const { tip, playing, picks, checked } = advice;
  const lane = tip?.lanes[0] ?? "BOT";
  return (
    <Section layer="guide" title="Lane advice" end={<span className="xs faint">{roleName(lane)}{lane === "SUPPORT" ? "" : " lane"}</span>} className="dw-against">
      {tip && (
        <div className="dw-lane">
          <h3 className="dw-lane-head">Playing against {name}</h3>
          <Ability tip={tip} />
          <div className="la-block"><span className="la-label t-weak">Window</span><Lead text={tip.weakness} /></div>
          <div className="la-block"><span className="la-label t-trick">Trick</span><Lead text={tip.trick} /></div>
          {picks && <Picks data={picks} name={name} nameOf={nameOf} onView={onView} />}
          {tip.partners && <Disclosure summary="How lane partners change it"><p className="small">{tip.partners}</p></Disclosure>}
          <p className="xs muted dw-tip-credit">
            {tip.credit ? <>{tip.credit.creator}&apos;s read · <Watch credit={tip.credit} /></> : "Written from the ability text"} · Kit basics checked on <span className="tnum">{checked}</span>
            {tip.unconfirmed && <span className="dw-tip-open">Creator&apos;s claim, not in Riot&apos;s text: {tip.unconfirmed}.</span>}
          </p>
        </div>
      )}
      {playing && <Playing playing={playing} name={name} />}
    </Section>
  );
}

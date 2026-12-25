"use client";
// Pieces of one recorded game's build (components/GameBuild.tsx and Pro Builds): icons, the rune page, the level-up
// matrix, the items and the shop visits. Everything shows exactly what the game record holds; a field the record lacks is
// said to be missing, never filled in. Names are written beside the icons, so nothing essential waits for a hover. Icons come from Data Dragon at the game's patch, and
// every icon carries a themed tip (components/TipLayer.tsx renders `title`).
import { useState } from "react";
import {
  abilityIcon, clock, counted, fullRunes, itemIcon, itemTip, keyItems, maxRanks, overview, runeIcon, shopVisits, skillSummary,
  spellIcon, type BuildRow, type Skill,
} from "@/lib/pro-builds";
import type { PatchAssets } from "@/lib/schema";
import { Disclosure } from "@/components/Disclosure";
import { ItemChangeCard, markClass, markLabel, useItemMark } from "@/components/ItemChanges";
import { Popover } from "@/components/Popover";
import { fadeInOnce } from "@/lib/icon-fade";

export type IconSize = "xs" | "sm" | "md" | "lg";
const SKILLS: Skill[] = ["Q", "W", "E", "R"];

export function Icon({ src, label, tip, size = "md", dim, struck, chosen, named, className = "" }: {
  src?: string; label: string; tip?: string; size?: IconSize; dim?: boolean; struck?: boolean; chosen?: boolean; className?: string;
  /** The name is written beside the icon, so a screen reader hears it once. */
  named?: boolean;
}) {
  // Remember which src failed, not just that one did: switching games reuses this slot for another icon.
  const [bad, setBad] = useState<string>();
  return (
    <span className={`bicon ${size} ${dim ? "dim" : ""} ${struck ? "struck" : ""} ${chosen ? "chosen" : ""} ${className}`} title={tip === "" ? undefined : tip ?? label}>
      {src && bad !== src ? <img key={src} src={src} alt={named ? "" : label} loading="lazy" decoding="async" draggable={false} onLoad={fadeInOnce} onError={() => setBad(src)} />
        : <span className="bicon-fallback" aria-label={named ? undefined : label} aria-hidden={named || undefined}>{label.slice(0, 2)}</span>}
    </span>
  );
}

/** An item icon. One Riot changed since the game (components/ItemChanges.tsx) carries a corner mark and opens what changed. */
export function Item({ a, id, extra, size, struck, named, className = "" }: { a?: PatchAssets; id: number; extra?: string; size?: IconSize; struck?: boolean; named?: boolean; className?: string }) {
  const mark = useItemMark(id);
  const label = a?.items[id]?.name ?? mark?.name ?? `Item ${id}`;
  if (!mark) return <Icon src={a ? itemIcon(a, id) : undefined} label={label} tip={itemTip(a, id, extra)} size={size} struck={struck} named={named} className={className} />;
  return (
    <Popover label={`${label}: ${markLabel(mark)}`} triggerClass="item-mark-trigger" trigger={
      <Icon src={a ? itemIcon(a, id) : undefined} label={`${label}, ${markLabel(mark)}`} tip="" size={size} struck={struck} className={`${className} ${markClass(mark)}`} />}>
      {() => <ItemChangeCard mark={mark} extra={extra} />}
    </Popover>
  );
}

export const itemName = (a: PatchAssets | undefined, id: number) => a?.items[id]?.name ?? `Item ${id}`;
export const runeName = (a: PatchAssets | undefined, id: number) => a?.runes[id]?.name ?? `Rune ${id}`;
export const spellName = (a: PatchAssets | undefined, id: number) => a?.spells[id]?.name ?? `Spell ${id}`;
export const treeName = (a: PatchAssets | undefined, id: number) => a?.trees[id]?.name ?? `Tree ${id}`;

export function Rune({ a, id, size = "md", dim, chosen, named }: { a?: PatchAssets; id: number; size?: IconSize; dim?: boolean; chosen?: boolean; named?: boolean }) {
  const rn = a?.runes[id];
  return <Icon src={rn && runeIcon(rn.icon)} label={runeName(a, id)} size={size} dim={dim} chosen={chosen} named={named}
    tip={`${runeName(a, id)}${chosen ? " · chosen" : dim ? " · not chosen" : ""}${rn?.short ? `\n${rn.short}` : ""}`} />;
}
export const Tree = ({ a, id, size = "sm", named }: { a?: PatchAssets; id: number; size?: IconSize; named?: boolean }) =>
  <Icon src={a?.trees[id] && runeIcon(a.trees[id].icon)} label={treeName(a, id)} size={size} named={named} />;

export function Spell({ a, id, casts, size = "md" }: { a?: PatchAssets; id: number; casts?: number; size?: IconSize }) {
  const sp = a?.spells[id];
  return (
    <span className="build-spell">
      <Icon src={a && spellIcon(a, id)} label={spellName(a, id)} size={size} named tip={`${spellName(a, id)}${sp?.cooldown ? `\nCooldown ${sp.cooldown}s` : ""}${casts != null ? `\nCast ${casts} times in this game` : ""}`} />
      <span className="build-spell-text"><span className="small">{spellName(a, id)}</span>{casts != null && <span className="xs muted tnum">{casts} casts</span>}</span>
    </span>
  );
}

// ---------- runes ----------
/** One tree as the client shows it: every option per row, the chosen ones bright, the others subdued. */
function RuneTree({ a, id, chosen, secondary }: { a?: PatchAssets; id: number; chosen: Set<number>; secondary?: boolean }) {
  const t = a?.trees[id];
  if (!t) return <p className="xs muted">Rune tree {id} is not named in this patch&apos;s files.</p>;
  return (
    <div className={`rune-tree ${secondary ? "secondary" : "primary"}`}>
      <span className="xs"><b>{t.name}</b></span>
      {t.rows.slice(secondary ? 1 : 0).map((row, i) => (
        <div key={i} className={`rune-row ${!secondary && i === 0 ? "keystone" : ""}`}>
          {row.map((x) => <Rune key={x} a={a} id={x} size={!secondary && i === 0 ? "md" : "sm"} chosen={chosen.has(x)} dim={!chosen.has(x)} />)}
        </div>
      ))}
    </div>
  );
}

/** One column of the rune page: what it is, then each rune taken, icon and name. */
function RuneGroup({ title, note, icon, children }: { title: string; note?: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rune-group">
      <div className="rune-group-head">{icon}<b className="small">{title}</b>{note && <span className="xs muted">{note}</span>}</div>
      {children}
    </div>
  );
}
const RunePicks = ({ a, ids, keystone }: { a?: PatchAssets; ids: number[]; keystone?: boolean }) => (
  <ul className="rune-picks">
    {ids.map((x, i) => (
      <li key={`${x}-${i}`} className={keystone && i === 0 ? "keystone" : undefined}><Rune a={a} id={x} size={keystone && i === 0 ? "md" : "sm"} chosen named /><span>{runeName(a, x)}</span></li>
    ))}
  </ul>
);

/** The rune page of one game: the runes taken, named, by tree; the options passed over open below. A record with only the
 *  keystone shows that and says so. */
export function RunePage({ r }: { r: BuildRow }) {
  const a = r.assets, ru = r.build.runes;
  if (!ru) return <p className="small muted">Runes were not recorded for this game.</p>;
  const full = fullRunes(ru);
  if (!full) return (
    <div className="rune-partial">
      <RuneGroup title={treeName(a, ru.primary)} note="Primary" icon={<Tree a={a} id={ru.primary} size="xs" named />}><RunePicks a={a} ids={[ru.keystone]} keystone /></RuneGroup>
      <p className="xs muted">Full rune page unavailable: the source gave only the keystone for this game. The other runes are not shown rather than guessed.</p>
    </div>
  );
  const chosen = new Set([full.keystone, ...full.primaryRunes, ...full.secondaryRunes]);
  return (
    <div className="rune-page">
      <div className="rune-groups">
        <RuneGroup title={treeName(a, full.primary)} note="Primary" icon={<Tree a={a} id={full.primary} size="xs" named />}><RunePicks a={a} ids={[full.keystone, ...full.primaryRunes]} keystone /></RuneGroup>
        <RuneGroup title={treeName(a, full.secondary)} note="Secondary" icon={<Tree a={a} id={full.secondary} size="xs" named />}><RunePicks a={a} ids={full.secondaryRunes} /></RuneGroup>
        <RuneGroup title="Stat shards">{full.shards ? <RunePicks a={a} ids={full.shards} /> : <p className="xs muted">Not recorded for this game.</p>}</RuneGroup>
      </div>
      <Disclosure summary="All rune options" className="build-fold" lazy>
        <div className="rune-options"><RuneTree a={a} id={full.primary} chosen={chosen} /><RuneTree a={a} id={full.secondary} chosen={chosen} secondary /></div>
      </Disclosure>
    </div>
  );
}

// ---------- skills ----------
const LEVELS = 18;

/** Q / W / E / R by levels 1–18, the ability levelled at each marked in its own row. Points the record does not reach stay
 *  empty and muted; extra points (champions that take more ability points than levels) add columns, numbered as points.
 *  ARIA table roles on plain grids, not a <table>: this opens inside the Pro Drafts and Match history tables, whose row
 *  and cell styles (and the site's own th / td rules) would otherwise restyle it (alan, 2026-12-25: the levels had
 *  collapsed into one column). Only this box scrolls sideways; the ability names stay put. */
export function SkillGrid({ r }: { r: BuildRow }) {
  const a = r.assets, b = r.build;
  if (!b.skills) return <p className="small muted">Skill order was not recorded for this game.</p>;
  const seq = [...b.skills] as Skill[];
  const cols = Array.from({ length: Math.max(LEVELS, seq.length) }, (_, i) => i);
  const ab = a?.abilities[b.champion];
  const points = seq.length > LEVELS;
  const label = points ? "Ability given each point, in order" : "Ability levelled at each champion level";
  return (
    <div className="skill-scroll" role="region" aria-label={label} tabIndex={0}>
      <div className="skill-grid" role="table" aria-label={label} style={{ "--cols": cols.length } as React.CSSProperties}>
        <div className="skill-row head" role="row">
          <span className="skill-ability" role="columnheader"><span className="xs muted">{points ? "Point" : "Level"}</span></span>
          {cols.map((i) => <span key={i} role="columnheader" className={`skill-cell tnum ${i >= seq.length ? "unreached" : ""}`}>{i + 1}{i >= seq.length && <span className="sr-only">, not recorded</span>}</span>)}
        </div>
        {SKILLS.map((k) => (
          <div key={k} className="skill-row" role="row" data-skill={k}>
            <span className="skill-ability" role="rowheader"><Icon src={a && abilityIcon(a, b.champion, k)} label={ab?.[k].name ?? k} size="sm"
              tip={`${k} · ${ab?.[k].name ?? "Ability"}${ab ? `\nMax rank ${ab[k].maxrank}` : ""}`} /><b>{k}</b></span>
            {cols.map((i) => {
              const up = seq[i] === k;
              return <span key={i} role="cell" className={`skill-cell tnum ${up ? "up" : i >= seq.length ? "unreached" : ""}`} data-level={up ? i + 1 : undefined}>{up ? i + 1 : null}</span>;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Max order, first three, ultimate levels and casts: each said once, from the recorded order only. */
export function SkillSummaryLine({ r }: { r: BuildRow }) {
  const b = r.build;
  if (!b.skills) return null;
  const s = skillSummary(b.skills, maxRanks(r));
  const rAt = [...b.skills].flatMap((k, i) => (k === "R" ? [i + 1] : []));
  return (
    <dl className="skill-summary tnum">
      <div><dt>{s.maxed.length === s.order.length ? "Max order" : "Most points"}</dt><dd>{s.order.join(" → ")}</dd></div>
      <div><dt>First three</dt><dd>{s.first.join(" ")}</dd></div>
      <div><dt>{s.levels > LEVELS ? "R at points" : "R at levels"}</dt><dd>{rAt.length ? rAt.join(", ") : "None"}</dd></div>
      {b.skillCasts && <div><dt>Casts</dt><dd className="skill-casts">{SKILLS.map((k, i) => <span key={k}><span className="muted">{k}</span> {b.skillCasts![i]}</span>)}</dd></div>}
    </dl>
  );
}

export function SkillNotes({ r }: { r: BuildRow }) {
  const b = r.build;
  if (!b.skills) return null;
  const s = skillSummary(b.skills, maxRanks(r));
  const notes = [
    s.levels < LEVELS && `${s.levels} level-ups recorded. ${s.levels + 1 === LEVELS ? `Level ${LEVELS} has` : `Levels ${s.levels + 1}–${LEVELS} have`} no recorded point, so ${s.levels + 1 === LEVELS ? "it stays" : "they stay"} empty.`,
    s.levels > LEVELS && `${s.levels} ability points recorded. This champion takes more points than champion levels, so the columns count points.`,
    s.maxed.length < s.order.length && "Not every basic ability was maxed, so the order is by points taken.",
  ].filter(Boolean);
  return notes.length ? <p className="xs muted skill-notes">{notes.join(" ")}</p> : null;
}

// ---------- items ----------
/** One item with its name written out and, under it, when it happened. */
function ItemTile({ a, id, note, extra, struck, size = "md" }: { a?: PatchAssets; id: number; note?: string; extra?: string; struck?: boolean; size?: IconSize }) {
  return (
    <li className="item-tile"><Item a={a} id={id} size={size} struck={struck} extra={extra} named />
      <span className="item-tile-text"><span className="item-tile-name">{itemName(a, id)}</span>{note && <span className="xs muted tnum">{note}</span>}</span></li>
  );
}

/** Starting items, then every completed item and boots in the order bought with their times, then the final inventory. */
export function BuildOverview({ r }: { r: BuildRow }) {
  const a = r.assets, b = r.build, o = overview(b, a), key = keyItems(b, a);
  const row = (label: string, tip: string, body: React.ReactNode) => (
    <div className="item-group"><h3 className="label" title={tip}>{label}</h3>{body}</div>
  );
  const none = (text: string) => <p className="xs muted">{text}</p>;
  return (
    <div className="item-groups">
      {o.complete ? <>
        {row("Starting items", "Bought before leaving base", o.starting.length
          ? <ul className="item-tiles">{counted(o.starting).map(({ id, n }) => <ItemTile key={id} a={a} id={id} note={n > 1 ? `× ${n}` : undefined} />)}</ul> : none("None recorded"))}
        {row("Completed items and boots", "In the order bought, with the game time of each purchase", key.length
          ? <ol className="item-tiles">{key.map((k) => <ItemTile key={`${k.id}-${k.at}`} a={a} id={k.id} struck={k.soldAt != null}
              note={`${clock(k.at)}${k.soldAt != null ? ` · Sold ${clock(k.soldAt)}` : ""}`} extra={`Bought at ${clock(k.at)}${k.soldAt != null ? `\nSold at ${clock(k.soldAt)}` : ""}`} />)}</ol> : none("No completed item or boots bought"))}
      </> : none("Purchase log not recorded for this game.")}
      {row("Final inventory", "Inventory when the game ended", b.final ? (
        <ul className="item-tiles">
          {b.final.map((id, i) => (id ? <ItemTile key={i} a={a} id={id} /> : <li key={i} className="item-tile"><span className="bicon md empty" /><span className="item-tile-text muted">Empty slot</span></li>))}
          {b.trinket && <ItemTile a={a} id={b.trinket} note={a?.items[b.trinket]?.kind === "trinket" ? "Trinket" : undefined} />}
        </ul>
      ) : none("Not recorded"))}
    </div>
  );
}

/** Every buy and sell in game time, grouped into shop visits, folded away until asked for. */
export function PurchaseTimeline({ r }: { r: BuildRow }) {
  const a = r.assets, visits = shopVisits(r.build, a);
  if (!visits.length) return null; // the overview above already says the log is missing
  const keys = new Set(keyItems(r.build, a).map((k) => k.id));
  const steps = visits.reduce((n, v) => n + v.steps.length, 0);
  return (
    <Disclosure summary="All shop visits" meta={`${visits.length} visit${visits.length > 1 ? "s" : ""}, ${steps} buys and sales`} className="build-fold" lazy>
      <ol className="build-timeline" aria-label="Purchases in game time">
        {visits.map((v) => (
          <li key={v.at}>
            <b className="xs tnum">{clock(v.at)}</b>
            <ul>
              {v.steps.map((s, i) => (
                <li key={i} className={keys.has(s.item) ? "key" : undefined} data-step={`${s.at}:${s.item}:${s.sold ? "sell" : "buy"}`}>
                  <Item a={a} id={s.item} size="xs" struck={s.sold} named className={s.kind === "completed" ? "completed" : undefined}
                    extra={`${s.sold ? "Sold" : "Bought"} at ${clock(s.at)}${s.kind === "completed" ? " · completed item" : s.kind === "component" ? " · component" : ""}`} />
                  <span>{s.sold && <span className="step-sold">Sold </span>}{itemName(a, s.item)}</span>
                  {s.at !== v.at && <span className="step-at xs muted tnum">{clock(s.at)}</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p className="xs muted">Completed items and boots are bold. An item built from parts is listed when it is bought, and its parts keep their own purchase.</p>
    </Disclosure>
  );
}

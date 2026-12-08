"use client";
import { Fragment, useEffect, useState } from "react";
import { Popover } from "./Popover";
import type { Freshness } from "@/lib/pro-games";
import { coverage, settled } from "@/lib/freshness-view";

// The daily pro-data refresh (.github/workflows/refresh-pro-data.yml) commits only when verified data changes, so the
// build knows when data last changed but not when it was last checked. The latest successful scheduled check comes from
// GitHub's public Actions API when it answers; otherwise the check stored with the data is shown.
const runsUrl = (workflow: string) => `https://api.github.com/repos/adequate-alan/lol-drafting/actions/workflows/${workflow}/runs?status=success&branch=main&per_page=10`;

type Run = { run_started_at?: string; updated_at?: string };
// Each schedule is set at both its EDT and EST hour and the off-season one ends at the gate in seconds, still "success".
// Such a run checked nothing (6-8 s), so it never counts as a check; a real one takes 20 s or more even when nothing
// changed (a no-change check on 2026-10-14 took 24 s).
const CHECKED_MS = 15_000;
export const lastCheckedRun = (runs: Run[] | undefined) =>
  runs?.find((r) => r.run_started_at && r.updated_at && Date.parse(r.updated_at) - Date.parse(r.run_started_at) >= CHECKED_MS)?.updated_at ?? null;

export const day = (iso: string | null) => iso ? new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : undefined;
const latest = (xs: (string | null | undefined)[]) => xs.filter((x): x is string => !!x).sort().at(-1) ?? null;

// Unauthenticated API calls are limited to 60 an hour per IP, so one answer (or failure) is reused for an hour across pages.
const TTL = 60 * 60 * 1000;
type Cached = { at: number; value: string | null };
const readCache = (key: string): Cached | undefined => {
  try { const c = JSON.parse(localStorage.getItem(key) ?? "null") as Cached | null; return c && Date.now() - c.at < TTL ? c : undefined; } catch { return undefined; }
};
const writeCache = (key: string, value: string | null) => { try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), value })); } catch { /* storage blocked */ } };

/** When a workflow last finished successfully on main, from GitHub's public Actions API; null until (or unless) it answers. */
export function useLastRun(workflow: string, cacheKey: string) {
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => {
    const cached = readCache(cacheKey);
    if (cached) { setValue(cached.value); return; }
    let live = true;
    fetch(runsUrl(workflow), { headers: { Accept: "application/vnd.github+json" } })
      .then((r) => (r.ok ? r.json() : undefined))
      .then((j: { workflow_runs?: Run[] } | undefined) => {
        const v = lastCheckedRun(j?.workflow_runs);
        writeCache(cacheKey, v);
        if (live) setValue(v);
      })
      .catch(() => writeCache(cacheKey, null) /* offline or rate-limited: the stored date stays */);
    return () => { live = false; };
  }, [workflow, cacheKey]);
  return value;
}

export function ProFreshness({ items, compact = false }: { items: Freshness[]; compact?: boolean }) {
  const checked = useLastRun("refresh-pro-data.yml", "pro-freshness-check-v2");
  const updated = latest(items.map((i) => i.lastUpdate));
  const check = latest([...items.map((i) => i.lastCheck), checked]);
  const status = (i: Freshness) => i.status === "complete" ? "Completed" : "Ongoing";
  // Tracked events Gol.gg hasn't listed yet share one item instead of one "not on Gol.gg yet" each.
  const waiting = items.filter((i) => !i.listed);
  const listed = items.filter((i) => i.listed);
  const detail = [
    ...listed.map((i) => `${i.label}: ${status(i).toLowerCase()}${i.games != null ? `, ${i.recorded} of ${i.games} games recorded` : ""}`),
    ...(waiting.length ? [`Not on Gol.gg yet: ${waiting.map((i) => i.label).join(", ")}`] : []),
    ...(check ? [`Last checked ${new Date(check).toLocaleString("en-US", { timeZone: "America/New_York", timeZoneName: "short" })}`] : []),
  ].join("\n");
  // Compact (Pro Drafts, alan 2026-10-13): one quiet line, with each tournament's status and the exact check in its tooltip.
  if (compact) return (
    <p className="pro-freshness compact xs muted"><span title={detail}>Data updated {day(updated) ?? "—"}{check ? ` · checked ${day(check)}` : ""}</span></p>
  );
  const exact = check ? new Date(check).toLocaleString("en-US", { timeZone: "America/New_York", timeZoneName: "short" }) : undefined;
  // Everything finished and counted (alan, 2026-12-08, audit M5; lib/freshness-view.ts): one line with the coverage
  // counts and a chevron; the per-tournament breakdown opens from it. Anything live, pending or unknown shows the full line.
  if (settled(items)) {
    const c = coverage(items);
    return (
      <p className="pro-freshness one xs muted">
        <Popover label="Data status" triggerClass="fresh-line" className="ce"
          trigger={<><span>Data through {day(updated)} · {c.tournaments} {c.tournaments === 1 ? "tournament, finished" : "tournaments, all finished"} · <span className="tnum">{c.recorded} of {c.games}</span> games recorded</span>
            <svg className="select-chevron" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg></>}>
          {() => (
            <div className="ce-card">
              <header className="pop-head"><span className="pop-title">Data status</span><span>All tracked tournaments finished</span></header>
              <dl className="pop-kv">
                <dt>Last updated</dt><dd>{day(updated)}</dd>
                {check && <><dt>Last checked</dt><dd>{exact}</dd></>}
                {listed.map((i) => <Fragment key={i.event}><dt>{i.label}</dt><dd>{status(i)} · <span className="tnum">{i.recorded}/{i.games}</span> games recorded</dd></Fragment>)}
              </dl>
            </div>
          )}
        </Popover>
      </p>
    );
  }
  return (
    <p className="pro-freshness xs muted">
      <span>Last updated: {day(updated) ?? "—"}</span>
      {check && <span title={new Date(check).toLocaleString("en-US", { timeZone: "America/New_York", timeZoneName: "short" })}>Last checked: {day(check)}</span>}
      {items.filter((i) => i.listed).map((i) => <span key={i.event}>{i.label} {status(i)}{i.games != null ? ` · ${i.recorded}/${i.games} games recorded` : ""}</span>)}
      {waiting.length > 0 && <span title="Tracked by the pro-data refresh; Gol.gg hasn't listed these yet">Not on Gol.gg yet: {waiting.map((i) => i.label).join(", ")}</span>}
    </p>
  );
}

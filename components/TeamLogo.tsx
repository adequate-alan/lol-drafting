"use client";
import blg from "@/assets/teams/blg.webp";
import geng from "@/assets/teams/geng.webp";
import { useState } from "react";
import { BASE_PATH } from "@/lib/site";
import { markOf } from "./team-marks";

// Team logos for the Worlds 2026 Finals hub (alan, 2026-11-14). Each team's own mark, read from Wikipedia's file
// pages on 2026-11-14: Gen.G's shield (File:Gen.G Logo.svg, public domain, trademarked) and Bilibili Gaming's current
// logo (File:Bilibili Gaming logo (2021).png, a non-free logo there). Shown unaltered, only to name the two finalists,
// on an ivory tile in both themes so the black Gen.G lettering stays readable. Fixed size in markup: nothing shifts.
const LOGOS = { geng: { img: geng, name: "Gen.G" }, blg: { img: blg, name: "Bilibili Gaming" } };

export function TeamLogo({ team, size = 56 }: { team: keyof typeof LOGOS; size?: number }) {
  const { img, name } = LOGOS[team];
  const inner = size - 12; // the tile is `--team-logo` (56px) with 6px of ivory around the mark
  const scale = Math.min(inner / img.width, inner / img.height);
  const src = img.src.startsWith(BASE_PATH) || /^https?:/.test(img.src) ? img.src : `${BASE_PATH}${img.src}`;
  return (
    <span className="team-logo" data-team={team}>
      <img src={src} width={Math.round(img.width * scale)} height={Math.round(img.height * scale)} alt={`${name} logo`} draggable={false} />
    </span>
  );
}

// Team mark (alan, 2026-12-11; revised the same day: "logos should be bigger no square just the logo"): the team's
// own logo, unboxed on a transparent background, immediately left of its name in a table (Draft Room's Similar pro
// drafts). 28x24px on desktop, 26x22px on phones: an invisible alignment box, the logo contained in it, never clipped
// or stretched. Each theme shows the official variant that reads on its background (components/team-marks.ts); where
// Riot has none, the mark gets a hairline edge on its own outline in that theme only (`edge`). Matched only by exact
// team id or a listed archive alias; a team without one, or a logo that fails to load, is text only (an empty box of
// the same size where other rows have a mark, so names stay aligned). The name is always shown in full: the mark is
// decorative (empty alt, aria-hidden).
export const teamMarkKey = (team: string): string | undefined => (markOf(team) ? team : undefined);

const BOX = { w: 28, h: 24 };
const srcOf = (img: { src: string }) => (img.src.startsWith(BASE_PATH) || /^https?:/.test(img.src) ? img.src : `${BASE_PATH}${img.src}`);

export function TeamMark({ team, reserve = false }: { team: string; reserve?: boolean }) {
  const mark = markOf(team);
  const [failed, setFailed] = useState(false);
  if (!mark || failed) return reserve ? <span className="team-mark none" aria-hidden="true" /> : null;
  const same = mark.light === mark.dark;
  const one = (theme: "light" | "dark") => {
    const img = mark[theme];
    const cls = [same ? "mk-both" : `mk-${theme}`, mark.edge ? `mk-edge-${mark.edge}` : ""].filter(Boolean).join(" ");
    const scale = Math.min(BOX.w / img.width, BOX.h / img.height);
    return <img key={theme} className={cls} src={srcOf(img)} width={Math.max(1, Math.round(img.width * scale))} height={Math.max(1, Math.round(img.height * scale))}
      alt="" draggable={false} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
  };
  return (
    <span className="team-mark" aria-hidden="true" data-team={team}>
      {same ? one("light") : [one("light"), one("dark")]}
    </span>
  );
}

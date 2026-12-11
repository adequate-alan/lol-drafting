"use client";
import blg from "@/assets/teams/blg.webp";
import geng from "@/assets/teams/geng.webp";
import { useState } from "react";
import { BASE_PATH } from "@/lib/site";
import { BLG, GENG } from "@/lib/finals";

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

// Compact team mark (alan, 2026-12-11): a small decorative logo immediately left of a team's name in a table (Draft
// Room's Similar pro drafts), from the same two trusted assets above, matched only by the exact team names the pro data
// already uses as stable ids (lib/finals.ts GENG, BLG). Any other team, or a logo that fails to load, is text only
// (an invisible tile of the same size where other rows have a mark, so names stay aligned and nothing shifts). The name beside it is always shown in full:
// the mark adds nothing a screen reader needs (empty alt, aria-hidden).
const MARKS: Record<string, keyof typeof LOGOS> = { [GENG]: "geng", [BLG]: "blg" };
export const teamMarkKey = (team: string): keyof typeof LOGOS | undefined => MARKS[team];

export function TeamMark({ team, reserve = false }: { team: string; reserve?: boolean }) {
  const key = teamMarkKey(team);
  const [failed, setFailed] = useState(false);
  // No trusted logo: text only. `reserve` (a table where another row has a mark) keeps an invisible tile so names line up.
  if (!key || failed) return reserve ? <span className="team-mark none" aria-hidden="true" /> : null;
  const { img } = LOGOS[key];
  const box = 12; // inner box of the 16px tile (--team-mark)
  const scale = Math.min(box / img.width, box / img.height);
  const src = img.src.startsWith(BASE_PATH) || /^https?:/.test(img.src) ? img.src : `${BASE_PATH}${img.src}`;
  return (
    <span className="team-mark" aria-hidden="true" data-team={key}>
      <img src={src} width={Math.max(1, Math.round(img.width * scale))} height={Math.max(1, Math.round(img.height * scale))} alt="" draggable={false} loading="lazy" decoding="async" onError={() => setFailed(true)} />
    </span>
  );
}

"use client";
import { useState } from "react";
import { BASE_PATH } from "@/lib/site";
import { tournamentMarkOf } from "./tournament-marks";

// Tournament mark (alan, 2026-12-14): the tournament's official mark, small and unboxed, immediately left of its name.
// An invisible 20x14 alignment box (18x13 on phones); the mark is contained in it, never stretched or clipped. The
// name is always shown in full beside it, so the mark is decorative (empty alt, aria-hidden). A tournament without a
// verified mark, or a mark that fails to load, renders nothing and the name stands alone. Where the one official
// variant does not read on a theme's background (white or gold marks on the light page), a hairline edge follows the
// mark's own outline in that theme only, as team marks do (components/TeamLogo.tsx).
const BOX = { w: 20, h: 14 };
const srcOf = (img: { src: string }) => (img.src.startsWith(BASE_PATH) || /^https?:/.test(img.src) ? img.src : `${BASE_PATH}${img.src}`);

export function TournamentMark({ event }: { event: string | undefined }) {
  const mark = tournamentMarkOf(event);
  const [failed, setFailed] = useState(false);
  if (!mark || failed) return null;
  const { img } = mark;
  const scale = Math.min(BOX.w / img.width, BOX.h / img.height);
  return (
    <span className="tournament-mark" aria-hidden="true" data-mark={mark.name}>
      <img className={mark.edge ? `tm-edge-${mark.edge}` : undefined} src={srcOf(img)}
        width={Math.max(1, Math.round(img.width * scale))} height={Math.max(1, Math.round(img.height * scale))}
        alt="" draggable={false} decoding="async" onError={() => setFailed(true)} />
    </span>
  );
}

/** A tournament's name with its mark before it, for labels that identify the tournament (rows, chips, headers). */
export function TournamentName({ event, children }: { event: string | undefined; children: React.ReactNode }) {
  return <span className="tournament-name"><TournamentMark event={event} />{children}</span>;
}

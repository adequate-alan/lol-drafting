// Section switches as one app (alan, 2026-12-12: "meaningful view switches still feel like jumping to a different
// page"). Moving between sections (Draft Room, Champion Pool, Pairings, Comps, Pro Drafts, Meta, ...) is a peer move,
// so it is one restrained crossfade of the content column (`main.main`) and nothing travels: the old section dims the
// moment its link is pressed, and the new one rises from whatever opacity is on screen when it arrives. The sidebar,
// the phone header and the section marker never fade. Moves inside a section (Synergies tabs, Pro Builds' pinned view),
// filters, search params and hash writes are not section switches and stay instant here (tab strips keep their own
// fade, components/SlideSelection.tsx). Pure helpers; the DOM side is components/RouteFade.tsx.

/** How far the outgoing section dims while the next one loads. Never lower: no blank frame. */
export const DIM = 0.5;
/** A section that arrives before the dim got far still rises from at least this far down, so even an instant switch
 *  reads as one crossfade instead of a cut. */
export const MAX_START = 0.75;
/** The outgoing dim: an exit, about 70% of the arrival. */
export const LEAVE_MS = 110;
/** The incoming section rises over `--dur-swap`. */
export const ENTER_MS = 160;
/** A press whose page never arrives (a prevented link) gives the section back after this long. */
export const GIVE_UP_MS = 4000;

/** The section a path belongs to: its first segment after the base path ("/" for the Draft Room). */
export function sectionOf(pathname: string, base = ""): string {
  let p = pathname.split(/[?#]/)[0];
  if (base && (p === base || p.startsWith(base + "/"))) p = p.slice(base.length);
  const first = p.split("/").filter(Boolean)[0];
  return first ? `/${first}` : "/";
}

/** True when going from one path to the other changes section (and so crossfades). */
export function switchesSection(from: string, to: string, base = ""): boolean {
  return sectionOf(from, base) !== sectionOf(to, base);
}

/** The arrival starts from what is drawn now (between DIM and MAX_START), never from 0. Back / Forward start at DIM. */
export function enterFrom(current: number, leaving: boolean): number {
  if (!leaving || !Number.isFinite(current)) return DIM;
  return Math.max(DIM, Math.min(MAX_START, current));
}

/** The share of a full fade a partial distance needs, so a retarget never takes longer than the whole move. */
export function msFor(from: number, to: number, full: number): number {
  const span = 1 - DIM;
  const d = Math.min(1, Math.abs(to - from) / span);
  return Math.max(40, Math.round(full * d));
}

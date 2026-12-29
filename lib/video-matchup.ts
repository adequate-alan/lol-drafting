// The "Video-informed matchup read" inside a ranked counter chip (alan, 2026-12-29, on Karma support into Twitch: "shld
// gave video insights as to why"). No video names these pairs, so the read puts two chapters side by side and says so:
// what the favored champion does well and how to play against the opponent, each from that champion's own chapter with its
// moment. A chapter from another role is used only where the tip marks its points as holding there (`alsoFor`), and the
// card names that guide. Without a chapter the ability-text advice stands in, never credited to a video. It never sees the
// win rate, so it can't bend to it. Display only: no score, ranking, saved pairing or Counter label reads this.
import type { CardTip, ChampionAdvice, Credit } from "./champion-tips";
import type { Role } from "./schema";

export interface ReadPart { text: string; credit?: Credit } // no credit: written from the ability text
export interface ReadSource { champion: string; credit: Credit; from?: Role } // from: the role the chapter was made for, when it is another one
export interface VideoMatchup {
  why?: ReadPart; how?: ReadPart; watch?: ReadPart;
  sources: ReadSource[];
  video: boolean; // at least one part comes from a video
}

/** The chapter that speaks to the role: made for it, else one whose points hold there, else the ability-text advice for it. */
export function chapterFor(advice: ChampionAdvice | undefined, role: Role): CardTip | undefined {
  const tips = advice?.against ?? [];
  return tips.find((t) => t.credit && t.lanes.includes(role)) ?? tips.find((t) => t.credit && t.alsoFor?.includes(role)) ?? tips.find((t) => t.lanes.includes(role));
}

/** The read for `me` into `them`. `ahead`: the ranked list the chip sits in, which only decides whose side "why" tells. */
export function videoMatchup(tips: Record<string, ChampionAdvice>, me: string, them: string, role: Role, ahead: boolean): VideoMatchup {
  const mine = chapterFor(tips[me], role), theirs = chapterFor(tips[them], role);
  const part = (t: CardTip | undefined, text: string | undefined): ReadPart | undefined => (t && text ? { text, credit: t.credit } : undefined);
  const how = part(theirs, theirs?.weakness);
  const read = ahead
    ? { why: part(mine, mine?.edge), how, watch: part(theirs, theirs?.strength) }
    : { why: part(theirs, theirs?.strength), how, watch: part(mine?.credit && mine, mine?.weakness) };
  const used = Object.values(read).flatMap((p) => (p?.credit ? [p.credit] : []));
  const sources = ([[me, mine], [them, theirs]] as const).flatMap(([champion, t]) =>
    t?.credit && used.includes(t.credit) ? [{ champion, credit: t.credit, ...(!t.lanes.includes(role) && { from: t.lanes[0] }) }] : []);
  return { ...read, sources, video: sources.length > 0 };
}

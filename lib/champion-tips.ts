// Lane advice per champion (alan, 2026-12-07: "take the insight for each champion and put it on the champ"; extended to
// supports and to the bot laner's own side on 2026-12-29). data/champion-tips.json holds the records; this turns them into
// what the champion drawer shows, each with its credit. Attributed opinion and general reasoning, not an evidence layer:
// creator counter suggestions included (2026-12-29); nothing here is read by a score, a ranking, Counters or a saved pairing.
import { abilityArtUrl } from "./champion-icons";
import { patchLabel } from "./patch";
import type { ChampionTips, Role, SUPPORT_STYLES } from "./schema";

/** A link to a creator's video at one moment, "1:05". */
export interface Credit { creator: string; title: string; uploaded?: string; time: string; href: string }

/** How to play against the champion. No credit: written from Riot's ability text. */
export interface CardTip {
  lanes: Role[]; // the roles it is written for
  spell: { key: string; name: string; icon: string; cue: string; forms?: { keys: string; name: string; does: string }[] }; // the ability to track, `icon` a URL
  strength: string; weakness: string; trick: string; partners?: string;
  unconfirmed?: string; // a creator's claim Riot's text does not settle, named on the card
  credit?: Credit;
}
/** How to play the champion as the bot laner: lane type, win condition, support styles. */
export interface PlayTip { types: { label: string; read?: string; credit?: Credit }[]; win: string; supports: string[]; why: string; changes: string; credit?: Credit }

/** One champion, or one lane type, a creator's video puts ahead of the open champion. A suggestion, not a measured counter. */
export interface CreatorPick { id?: string; type?: string; examples?: string[]; why: string; when?: string; matched?: string; credit: Credit }
export interface CreatorPicks { role: Role; creator: string; picks: CreatorPick[]; none?: { text: string; credit: Credit } }

export interface ChampionAdvice { against: CardTip[]; picks: CreatorPicks[]; playing?: PlayTip; checked: string } // checked: the patch, as people read it
export interface RoleAdvice { tip?: CardTip; picks?: CreatorPicks; playing?: PlayTip; checked: string }

const STYLE_LABEL: Record<(typeof SUPPORT_STYLES)[number], string> = { engage: "Engage", catch: "Catch", enchanter: "Enchanter", peel: "Peel", poke: "Poke" };
const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
const at = (url: string, t: number) => { const u = new URL(url); u.searchParams.set("t", `${t}s`); return u.toString(); };

export function laneAdvice(data: ChampionTips): Record<string, ChampionAdvice> {
  const credit = (id: string, t: number): Credit => {
    const v = data.videos[id];
    return { creator: data.creators[v.creator].name, title: v.title, uploaded: v.uploaded, time: clock(t), href: at(v.url, t) };
  };
  const out: Record<string, ChampionAdvice> = {};
  const of = (id: string) => (out[id] ??= { against: [], picks: [], checked: patchLabel(data.checked.patch) });
  for (const { champion, video, t, lanes, spell, strength, weakness, trick, partners } of data.tips) {
    of(champion).against.push({ lanes: lanes ?? [data.videos[video!].role],
      spell: { ...spell, icon: abilityArtUrl(data.checked.dataDragon, spell.key, spell.icon) }, strength, weakness, trick, partners,
      unconfirmed: video != null ? data.checked.unconfirmed.find((u) => u.champion === champion)?.claim : undefined,
      credit: video != null ? credit(video, t!) : undefined });
  }
  for (const c of data.counters) {
    of(c.champion).picks.push({ role: c.role, creator: data.creators[data.videos[c.video].creator].name,
      picks: c.picks.map(({ champion: id, t, ...rest }) => ({ id, ...rest, credit: credit(c.video, t) })),
      none: c.none && { text: c.none.text, credit: credit(c.video, c.none.t) } });
  }
  const type = (k: (typeof data.playing)[number]["type"]) => data.laneTypes.types[k]!;
  for (const p of data.playing) {
    // The lane types the video puts ahead of this one, after any champion it names. Only for a champion the video itself
    // files under the type: our own filing is never shown as the creator's.
    if (p.video) {
      const v = data.laneTypes.video, own = type(p.type);
      const read = (of(p.champion).picks.find((x) => x.role === "BOT") ?? (of(p.champion).picks.push({ role: "BOT", creator: data.creators[data.videos[v].creator].name, picks: [] }), of(p.champion).picks.at(-1)!));
      read.picks.push(...own.into.map((i) => ({ type: type(i.type).label, why: i.why, credit: credit(v, data.laneTypes.grid),
        examples: data.playing.filter((x) => x.video && x.type === i.type && x.champion !== p.champion).map((x) => x.champion) })));
      if (own.none) read.none = { text: own.none, credit: credit(v, data.laneTypes.grid) };
    }
    of(p.champion).playing = { types: [p.type, ...(p.also ? [p.also] : [])].map((k) => ({ label: type(k).label, ...(p.video ? { read: type(k).read, credit: credit(data.laneTypes.video, type(k).readAt) } : {}) })), win: p.win,
      supports: p.supports.map((s) => STYLE_LABEL[s]), why: p.why, changes: p.changes,
      credit: p.video ? credit(data.laneTypes.video, type(p.type).t) : undefined };
  }
  return out;
}

/** What a card shows in one role: the tip written for that role, else the champion's bot-lane tip under its own lane label
 *  (a support tip never shows on another role's card), and the bot laner's own side in the bot role only. */
export function adviceFor(advice: ChampionAdvice | undefined, role: Role): RoleAdvice | undefined {
  if (!advice) return undefined;
  const tip = advice.against.find((t) => t.lanes.includes(role)) ?? advice.against.find((t) => t.lanes[0] === "BOT");
  const playing = role === "BOT" ? advice.playing : undefined;
  const picks = advice.picks.find((p) => p.role === role); // only in the role the video is about
  return tip || playing ? { picks, tip: tip && { ...tip, lanes: tip.lanes.includes(role) ? [role] : tip.lanes }, playing, checked: advice.checked } : undefined;
}

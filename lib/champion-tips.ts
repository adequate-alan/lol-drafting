// Creator lane tips per champion (alan, 2026-12-07): "take the insight for each champion and put it on the champ".
// data/champion-tips.json holds one paraphrased record per champion a video covers; this turns it into what the champion
// drawer shows, each with its creator, video and the exact moment. Attributed opinion, not an evidence layer: nothing
// here is read by a score, a ranking, Counters or a saved pairing.
import type { ChampionTips, Role } from "./schema";

export interface CardTip {
  role: Role; // the lane the video is about
  strength: string; weakness: string; trick: string;
  creator: string; title: string; uploaded: string;
  time: string; href: string; // the champion's chapter, "1:05", and the link that opens the video there
}

const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
const at = (url: string, t: number) => { const u = new URL(url); u.searchParams.set("t", `${t}s`); return u.toString(); };

export function tipsByChampion(data: ChampionTips): Record<string, CardTip> {
  const out: Record<string, CardTip> = {};
  for (const t of data.tips) {
    const video = data.videos[t.video];
    const creator = video && data.creators[video.creator];
    if (!video || !creator || out[t.champion]) continue; // one record per champion; tests keep the file free of both cases
    out[t.champion] = { role: video.role, strength: t.strength, weakness: t.weakness, trick: t.trick, creator: creator.name, title: video.title,
      uploaded: video.uploaded, time: clock(t.t), href: at(video.url, t.t) };
  }
  return out;
}

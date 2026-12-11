// How to play the comp (alan, 2026-12-11): three short answers under the Comp Check plan, each built only from what the
// plan read already decided, so the copy never says more than the rules and kits do.
//   Fight:  who starts and who follows, from the kits' fight-start field (primary / catch / follow-up) and the plan's
//           own definitions (a dive's starter and followers reach the backline). Two starters the kits cannot tell apart
//           are named together ("Jarvan IV or Alistar starts"); the read never invents an order.
//   Watch:  the top real weakness the plan kept (never an accepted tradeoff) and how to play around it, only for
//           weaknesses this file has advice for; anything else stays in Weak points as before.
//   Timing: when to force fights, from the comp's timing curve; "avoid dragging the game out late" only when late is its
//           weakest phase and soft (3 of 5 or less). No exact item counts beyond the timing read's own phases.
// Explanatory only (General Draft Logic): nothing here reaches a score, and it reads no enemy pick and no pro data.
import type { IdentityId, Slot } from "./analyze";
import type { PlanFinding } from "./plan";

export interface Playbook {
  fight: string | null;
  watch: { id: string; label: string; text: string } | null;
  timing: string | null;
}

type Curve = { early: number; mid: number; late: number };
const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "");
const either = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}` : xs[0] ?? "");
const nameOf = (s: Slot) => s.c.name;
const ORDER = ["TOP", "JUNGLE", "MID", "BOT", "SUPPORT"];
const byRole = (a: Slot, b: Slot) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role);

/** Plans that start fights. A poke, protect, pick, split or scaling comp is played by its win condition instead. */
const FIGHTING: IdentityId[] = ["dive", "wombo", "front-to-back", "skirmish", "tempo"];

export function fightLine(plan: IdentityId | null, slots: Slot[]): string | null {
  if (!plan || !FIGHTING.includes(plan)) return null;
  const dive = plan === "dive";
  const reach = (s: Slot) => s.c.kit.backlineAccess >= 2;
  const pool = slots.filter((s) => s.c.fightStart === "primary" && (!dive || reach(s)));
  const starters = (pool.length ? pool : slots.filter((s) => s.c.fightStart === "catch" && (!dive || reach(s)))).sort(byRole);
  if (!starters.length) return null;
  // Followers: in a dive, everyone else who reaches the backline with a real threat; otherwise every other champion with
  // follow-up crowd control (fight-start "follow-up") or real damage that joins the fight.
  const rest = slots.filter((s) => !starters.includes(s));
  const followers = (dive ? rest.filter((s) => reach(s) && (s.threat >= 2 || s.c.kit.followUp >= 2))
    : rest.filter((s) => s.c.fightStart === "follow-up" || (s.threat >= 2 && s.c.kit.followUp >= 2))).sort(byRole);
  const lead = starters.length === 1 ? `${nameOf(starters[0])} starts` : `${either(starters.map(nameOf))} starts`;
  const others = starters.length > 1 ? ["the other"] : [];
  const follow = [...followers.map(nameOf), ...others];
  const tail = follow.length ? `; ${join(follow)} ${follow.length === 1 ? "follows" : "follow"}` : "";
  return `${dive || plan === "wombo" ? "Go in together: " : ""}${lead}${tail}.`;
}

/** How to play around a kept weakness. Keys are rule ids from lib/model-v2/analyze.ts; each line restates what the rule
 *  itself says the problem is, as an action. */
export const PLAY_AROUND: Record<string, string> = {
  "low-tank-damage": "Go past their frontline to the carries; avoid long, drawn-out fights into tanky frontlines.",
  "no-tank-damage-vs": "Go past their frontline to the carries; avoid long, drawn-out fights into their tanks.",
  "armor-frontline": "Go past their frontline to the carries; armor on their tanks blunts long fights.",
  "no-sustained": "Burst one target and reset; long fights and objective trades go badly once cooldowns are spent.",
  "all-ad": "Expect armor: focus the squishiest targets rather than trading into their tanks.",
  "all-ap": "Expect magic resist: focus the squishiest targets rather than trading into their tanks.",
  "falls-off": "Close the game while ahead; a long game favours the enemy.",
  "weak-early": "Give up early neutral objectives you cannot contest and trade across the map instead.",
  "low-waveclear": "Move before waves crash on you; avoid fighting a siege under your own tower.",
  "short-range": "Fight in close quarters, around objectives and choke points, not in open lanes.",
  "no-frontline": "Keep fights short; a long front-to-back fight starts with a carry exposed.",
  "thin-frontline": "Keep fights short; once the one frontliner is down, the carries are next.",
  "carry-unprotected": "Keep the main carry behind the team and out of fog; peel before you chase.",
  "vulnerable-to-dive": "Keep the main carry behind the team and out of fog; peel before you chase.",
  "engage-no-follow-up": "Start a fight only when the rest of the team is close enough to follow.",
  "no-engage": "Let the enemy engage first and turn it; do not walk in without a starter.",
  "no-fight-start": "Let the enemy engage first and turn it; do not walk in without a starter.",
  "needs-setup": "Fight when a setup tool is ready; do not walk in without it.",
  "frontline-no-damage": "Take short fights for objectives; avoid all-ins the damage cannot finish.",
  "single-threat": "Play around the main carry; the fight ends when that carry dies, so protect them first.",
  "dive-disengaged": "Go in together, or bait their disengage before committing.",
  "poke-no-disengage": "Keep distance: poke first and back off when they walk forward.",
};

export function watchLine(real: PlanFinding[]): Playbook["watch"] {
  const w = real.find((x) => x.tier !== "accepted" && PLAY_AROUND[x.id]);
  return w ? { id: w.id, label: w.label, text: PLAY_AROUND[w.id] } : null;
}

const WHEN = { early: "before first items", mid: "at two to three items", late: "from four items on" } as const;

export function timingLine(t: Curve | null, kept: string[] = []): string | null {
  if (!t) return null;
  const phases = ["early", "mid", "late"] as const;
  const top = Math.max(t.early, t.mid, t.late);
  const peaks = phases.filter((k) => t[k] === top);
  if (peaks.length === 3) return null; // even across the game: no spike to push
  const when = peaks.length === 1 ? WHEN[peaks[0]] : peaks.join() === "mid,late" ? "from two to three items on" : peaks.join() === "early,mid" ? "before three items" : null;
  if (!when) return null;
  const low = Math.min(t.early, t.mid, t.late);
  // The weakest phase, said once: a "Falls off late" or "Weak early map" weakness already shown under Watch covers it.
  const lateSoft = t.late === low && t.late < top && t.late <= 3 && !kept.includes("falls-off");
  const earlySoft = t.early === low && t.early < top && t.early <= 3 && !kept.includes("weak-early") && !lateSoft;
  return `Push your advantage ${when}${lateSoft ? "; avoid dragging fights out late" : earlySoft ? "; play safe until then" : ""}.`;
}

export function playbook(plan: IdentityId | null, slots: Slot[], real: PlanFinding[], t: Curve | null): Playbook {
  const watch = watchLine(real);
  return { fight: fightLine(plan, slots), watch, timing: timingLine(t, watch ? [watch.id] : []) };
}

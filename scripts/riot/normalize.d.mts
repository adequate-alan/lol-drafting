// Types for normalize.mjs.
import type { Champion, PatchNote } from "../../lib/schema";
export function shortOf(patch: string): string;
export function isTracked(patch: string, first: string): boolean;
export function championResolver(champions: Champion[]): (name: string) => string | undefined;
export function championsIn(sentence: string, champions: Champion[]): string[];
type Group = { title?: string; changes: { label?: string; before?: string; after?: string; text: string }[] };
export function championVerdict(context: string, summary?: string, groups?: Group[]): "buff" | "nerf" | "adjustment" | "rework";
export function championRead(context: string, summary?: string, groups?: Group[]): { category: "buff" | "nerf" | "adjustment" | "rework"; basis: "riot-wording" | "stat-lines" };
export function lineDirection(change: Group["changes"][number], groupTitle?: string): 1 | -1 | 0 | null;
export function runeCategory(name: string): "keystone" | "minor" | "shard";
export function buildPatch(patchLabel: string, article: { title: string; url: string; published: string | null; rev: string | null; body: string },
  champions: Champion[], opts?: { now?: string; previous?: PatchNote }): { patch: Omit<PatchNote, "updatedAt">; warnings: string[] };

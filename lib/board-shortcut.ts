// Alt+P goes to the board (alan, 2026-12-08, audit M6): from anywhere in the Draft Room, Alt+P (Option+P on a Mac, "P"
// for pick) focuses the field of the role being picked. The first version used a plain "/", which replaced Firefox's own
// quick find on the page; alan asked for a key that overrides nothing. Alt+P is unused by Firefox, Chrome, Edge and
// Safari, and a modifier key means no single-character shortcut to turn off. It never fires while typing: not in a text
// field, a select or an editable region (Option+P types a character on a Mac), not with Ctrl, Cmd or Shift held (so
// browser shortcuts such as Ctrl+F and Ctrl+P keep their keys), and not during text composition. "/" and "'" are left
// to the browser.
type KeyLike = { key: string; code?: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean; isComposing?: boolean; defaultPrevented?: boolean; repeat?: boolean };
type TargetLike = { tagName?: string; isContentEditable?: boolean; getAttribute?: (name: string) => string | null } | null | undefined;

const TYPING = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const TYPING_ROLES = new Set(["textbox", "searchbox", "combobox", "spinbutton"]);
/** For aria-keyshortcuts. */
export const BOARD_KEY = "Alt+P";
/** The hint as shown: the Option sign on Apple keyboards, "Alt" elsewhere. */
export const boardKeyLabel = (platform: string | undefined) => (/mac|iphone|ipad/i.test(platform ?? "") ? "\u2325P" : "Alt P");

export function typingIn(target: TargetLike): boolean {
  if (!target) return false;
  if (TYPING.has((target.tagName ?? "").toUpperCase()) || target.isContentEditable) return true;
  return TYPING_ROLES.has(target.getAttribute?.("role") ?? "");
}

export function wantsBoard(e: KeyLike, target: TargetLike): boolean {
  // Option+P produces another character on a Mac, so the physical key counts as well as the letter.
  const p = e.code === "KeyP" || e.key === "p" || e.key === "P";
  if (!p || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing || e.defaultPrevented || e.repeat) return false;
  return !typingIn(target);
}
